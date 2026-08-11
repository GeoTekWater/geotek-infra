import pandas as pd
import numpy as np
import plotly.graph_objects as go
import pyvista as pv
from scipy.interpolate import griddata, make_interp_spline
import os
import re

try:
    pv.set_jupyter_backend('html')
except Exception:
    pass


class AdvancedResistivityPipeline:
    """
    File-in / figures-out resistivity analysis pipeline.

    Design keypoints:
      - load_file() reads csv/xlsx/txt/dat/xyz
      - multiple resistivity columns supported (self.res_cols)
      - conductivity -> resistivity fallback (1/sigma)
      - log10 interpolation for 2D/3D so order-of-magnitude ranges render correctly
      - run_pipeline() returns a dict of figures/artifacts for the web platform
      - 3D exported to standalone HTML for embedding

    Enhanced:
      - alias matching no longer false-matches short aliases (e.g. 'y' matching 'resistivity')
      - VERTICAL AXIS CONVENTION detected from the DATA: signed Z with negative values
        is treated as elevation (up-positive, plotted as-is); all-positive is treated as
        depth (positive-down, reversed/negated). Fixes upside-down sections.
      - fence diagram rebuilt as proper per-line structured panels (old delaunay_2d
        collapsed), sharing ONE color scale so panels are comparable line-to-line
      - cleaning masks per-column so one bad column can't delete valid rows from others
      - 1D comparison also works in long format (one curve per line)
      - PLOTS DISPLAY INLINE (show=True): plotly via .show(), 3D embedded in-notebook
    THIS VARIANT: 2D sections FILL the full rectangle (connectgaps, no footprint mask),
    PLUS an optional recommended drill point can be overlaid on the 2D section via a
    drill_point=dict(...) argument, and a volumetric 3D render is available.

    drill_point schema (2D only; keys other than x are optional):
        {'x': <distance>, 'depth': <depth or elevation>,
         'label': 'Recommended drill point', 'lon': <deg>, 'lat': <deg>}
    - 2D: needs x; add depth to also draw the target star + drill line.
    - depth/elevation must match the file's own vertical convention (positive-down depth
      OR signed elevation) -- the same value you'd read off the axis.

    """

    def __init__(self):
        self.df = None
        self.standardized_cols = {}
        self.res_cols = []
        self.depth_is_elevation = False
        self.plot_capabilities = {'1D': False, '2D': False, '3D': False, 'Fallback': False}
        self.plot_types = {}
        self.MAX_1D_ROWS = 5000
        self.MAX_1D_LINES = 8
        self._plotter_3d = None
        self.volume_available = False
        self._html_3d = None

        self.aliases = {
            'x': ['x', 'x_loc', 'distance', 'profile_pos', 'easting', 'lon', 'longitude'],
            'y': ['y', 'y_loc', 'line', 'line_id', 'profile_id', 'northing', 'lat', 'latitude'],
            'depth': ['z', 'depth', 'n_factor', 'elevation', 'elev', 'level', 'pseudo_depth'],
            'spacing_1d': ['ab/2', 'ab', 'spacing', 'a_spacing', 'electrode_spacing', 'l'],
            'conductivity': ['cond', 'conductivity', 'sigma']
        }
        self.res_keywords = ['rho', 'resistivity', 'res', 'ohm_m', 'ves']

    def load_file(self, filepath):
        ext = os.path.splitext(filepath)[1].lower()
        if ext == '.csv':
            self.df = pd.read_csv(filepath)
        elif ext in ['.xlsx', '.xls']:
            self.df = pd.read_excel(filepath)
        elif ext in ['.txt', '.dat', '.xyz']:
            self.df = pd.read_csv(filepath, sep=None, engine='python')
        else:
            raise ValueError(f"Unsupported file format: {ext}")
        print(f"Loaded {len(self.df)} rows from {filepath}")

    @staticmethod
    def _alias_matches(alias, col_lower):
        if len(alias) <= 2:
            return alias == col_lower
        return alias == col_lower or re.search(re.escape(alias), col_lower) is not None

    def detect_and_transform_columns(self):
        cols_lower = {col: str(col).lower().strip() for col in self.df.columns}

        for std_name, alias_list in self.aliases.items():
            for orig_col, lower_col in cols_lower.items():
                if any(self._alias_matches(a, lower_col) for a in alias_list):
                    self.standardized_cols[std_name] = orig_col
                    break

        for orig_col, lower_col in cols_lower.items():
            if any(key in lower_col for key in self.res_keywords):
                self.res_cols.append(orig_col)

        self.enforce_numeric()

        if 'depth' in self.standardized_cols:
            dcol = self.standardized_cols['depth']
            name = str(dcol).lower()
            col_min = self.df[dcol].min()
            self.depth_is_elevation = ('elev' in name) or (pd.notna(col_min) and col_min < 0)

        if not self.res_cols and 'conductivity' in self.standardized_cols:
            cond_col = self.standardized_cols['conductivity']
            self.df['calculated_resistivity'] = np.where(
                self.df[cond_col] == 0, np.nan, 1.0 / self.df[cond_col])
            self.res_cols.append('calculated_resistivity')

        print(f"Detected standardized columns: {self.standardized_cols}")
        print(f"Detected resistivity columns: {self.res_cols}")
        print(f"Vertical axis convention: {'elevation (up-positive)' if self.depth_is_elevation else 'depth (positive down)'}")

    def enforce_numeric(self):
        cols_to_clean = list(self.standardized_cols.values()) + self.res_cols
        for col in set(cols_to_clean):
            if col in self.df.columns:
                self.df[col] = pd.to_numeric(self.df[col], errors='coerce')

    def clean_data(self, clip_high_outliers=True, high_quantile=0.995):
        initial_rows = len(self.df)
        for res_col in self.res_cols:
            self.df.loc[self.df[res_col] <= 0, res_col] = np.nan
            if clip_high_outliers:
                upper = self.df[res_col].quantile(high_quantile)
                if np.isfinite(upper):
                    self.df.loc[self.df[res_col] > upper, res_col] = np.nan
        self.df = self.df.dropna(subset=self.res_cols, how='all')
        print(f"Data cleaned: {initial_rows - len(self.df)} rows removed "
              f"(no usable resistivity); non-physical/extreme values set to NaN per column.")

    def evaluate_and_route(self):
        if not self.res_cols:
            print("No resistivity or conductivity data found.")
            return

        total_rows = len(self.df)
        has_x = 'x' in self.standardized_cols
        has_y = 'y' in self.standardized_cols
        has_depth = 'depth' in self.standardized_cols
        has_spacing = 'spacing_1d' in self.standardized_cols
        n_lines = self.df[self.standardized_cols['y']].nunique() if has_y else 0

        if has_spacing and total_rows <= self.MAX_1D_ROWS:
            self.plot_capabilities['1D'] = True
            self.plot_types['1D'] = 'ves_spacing'
        elif has_depth and 2 <= n_lines <= self.MAX_1D_LINES and total_rows <= self.MAX_1D_ROWS:
            self.plot_capabilities['1D'] = True
            self.plot_types['1D'] = 'profile_compare'

        if has_x and has_depth:
            self.plot_capabilities['2D'] = True
            self.plot_types['2D'] = 'standard_pseudo'

        if has_x and has_y and has_depth:
            self.plot_capabilities['3D'] = True
            n_x = self.df[self.standardized_cols['x']].nunique()
            n_z = self.df[self.standardized_cols['depth']].nunique()
            is_regular = abs(n_x * n_lines * n_z - total_rows) < max(5, 0.02 * total_rows)
            if is_regular and n_lines >= 3:
                # a regular volume can be shown as fence, orthogonal slices, OR a
                # combined volumetric render; default depends on line count
                self.plot_types['3D'] = 'fence_diagram' if n_lines <= 10 else 'orthogonal_slices'
                self.volume_available = True
            elif 1 < n_lines <= 10:
                self.plot_types['3D'] = 'fence_diagram'
            elif n_lines > 10 and total_rows > 1000:
                self.plot_types['3D'] = 'orthogonal_slices'
            else:
                self.plot_types['3D'] = 'fence_diagram'

        if not any([self.plot_capabilities['1D'], self.plot_capabilities['2D'],
                    self.plot_capabilities['3D']]):
            if len(self.standardized_cols) > 0 and len(self.res_cols) > 0:
                self.plot_capabilities['Fallback'] = True

        print(f"Plot capabilities: {self.plot_capabilities}")
        print(f"Plot types: {self.plot_types}")

    def _vertical_axis_kwargs(self):
        return None if self.depth_is_elevation else 'reversed'

    @staticmethod
    def _drill_label(dp):
        base = dp.get('label', 'Recommended drill point')
        bits = []
        if 'lon' in dp and 'lat' in dp:
            bits.append(f"{dp['lat']:.5f}, {dp['lon']:.5f}")
        if 'depth' in dp and dp['depth'] is not None:
            bits.append(f"z={dp['depth']}")
        return base + (f" ({'; '.join(bits)})" if bits else "")

    def _add_drill_marker_2d(self, fig, dp):
        """Overlay a drill point + vertical drill-line on a 2D section figure.
        dp needs 'x'; 'depth' optional (a full drill line is drawn if given)."""
        if dp is None or 'x' not in dp:
            return
        x0 = dp['x']
        zcol = self.standardized_cols.get('depth')
        ztop = self.df[zcol].min() if (zcol and self.depth_is_elevation) else 0
        ztop = self.df[zcol].max() if (zcol and self.depth_is_elevation) else 0
        # surface reference: top of section
        if zcol is not None:
            ztop = self.df[zcol].max() if self.depth_is_elevation else self.df[zcol].min()
        ztarget = dp.get('depth', None)
        # vertical drill line from surface to target (or full section if no depth)
        zbot = ztarget if ztarget is not None else (
            self.df[zcol].min() if self.depth_is_elevation else self.df[zcol].max())
        fig.add_trace(go.Scatter(
            x=[x0, x0], y=[ztop, zbot], mode='lines',
            line=dict(color='black', width=2, dash='dot'),
            name='Drill path', hoverinfo='skip'))
        if ztarget is not None:
            fig.add_trace(go.Scatter(
                x=[x0], y=[ztarget], mode='markers+text',
                marker=dict(symbol='star', size=16, color='white',
                            line=dict(color='black', width=1.5)),
                text=[self._drill_label(dp)], textposition='top center',
                textfont=dict(color='black', size=11),
                name='Drill target'))
        return fig

    def plot_1d(self):
        mode = self.plot_types.get('1D', 'ves_spacing')
        fig = go.Figure()
        if mode == 'ves_spacing':
            x_col = self.standardized_cols['spacing_1d']
            series = [(rc, self.df, rc) for rc in self.res_cols]
            x_title = f"Electrode Spacing ({x_col})"
        else:
            x_col = self.standardized_cols['depth']
            y_col = self.standardized_cols['y']
            res_col = self.res_cols[0]
            series = [(f"Line {ln}", sub, res_col) for ln, sub in self.df.groupby(y_col)]
            x_title = f"Depth ({x_col})"

        for label, frame, res_col in series:
            temp = frame.dropna(subset=[x_col, res_col])
            temp = temp[(temp[x_col] > 0) & (temp[res_col] > 0)]
            if temp.empty:
                continue
            avg = temp.groupby(x_col, as_index=False)[res_col].mean().sort_values(by=x_col)
            xv, yv = avg[x_col].values, avg[res_col].values
            if len(xv) > 3:
                lx, ly = np.log10(xv), np.log10(yv)
                lxn = np.linspace(lx.min(), lx.max(), 300)
                xs, ys = 10 ** lxn, 10 ** make_interp_spline(lx, ly, k=3)(lxn)
            else:
                xs, ys = xv, yv
            fig.add_trace(go.Scatter(x=xv, y=yv, mode='markers', name=f"{label} (points)"))
            fig.add_trace(go.Scatter(x=xs, y=ys, mode='lines', name=f"{label} (curve)",
                                     hoverinfo='skip'))

        title = ("1D Vertical Electrical Sounding (VES)" if mode == 'ves_spacing'
                 else "1D Profile Comparison")
        fig.update_layout(title=title, xaxis_title=x_title,
                          yaxis_title="Apparent Resistivity (Ohm.m)",
                          xaxis_type="log", yaxis_type="log", template="plotly_white")
        return fig

    def plot_fallback_graph(self):
        possible_x_cols = [col for key, col in self.standardized_cols.items()
                           if key != 'conductivity']
        x_col = possible_x_cols[0]
        res_col = self.res_cols[0]
        temp_df = self.df.dropna(subset=[x_col, res_col]).sort_values(by=x_col)
        is_depth = any(k in str(x_col).lower()
                       for k in ['depth', 'z', 'level', 'elevation', 'pseudo'])
        fig = go.Figure()
        if is_depth:
            fig.add_trace(go.Scatter(x=temp_df[res_col], y=temp_df[x_col],
                                     mode='lines+markers', name='Data Profile'))
            fig.update_layout(title=f"Resistivity Log: {res_col} vs {x_col}",
                              xaxis_title=f"Resistivity [{res_col}] (Ohm.m)",
                              yaxis_title=f"Depth [{x_col}]",
                              yaxis_autorange=self._vertical_axis_kwargs(),
                              template="plotly_white")
        else:
            fig.add_trace(go.Scatter(x=temp_df[x_col], y=temp_df[res_col],
                                     mode='lines+markers', name='Data Profile'))
            fig.update_layout(title=f"Resistivity Profile: {res_col} vs {x_col}",
                              xaxis_title=x_col,
                              yaxis_title=f"Resistivity [{res_col}] (Ohm.m)",
                              template="plotly_white")
        return fig

    @staticmethod
    def _nice_log_ticks(vmin_log, vmax_log):
        """Colorbar ticks at 'nice' 1-2-5 resistivity values (…10,20,50,100,200,500…)
        that fall INSIDE the data's range, so the legend is properly labelled instead
        of showing a lone power-of-ten. Returns (tickvals_in_log10, ticktext_in_ohm_m)."""
        import math
        lo, hi = 10 ** vmin_log, 10 ** vmax_log
        ticks = []
        for d in range(math.floor(vmin_log), math.ceil(vmax_log) + 1):
            for m in (1, 2, 5):
                v = m * (10 ** d)
                if lo <= v <= hi:
                    ticks.append(v)
        if len(ticks) < 2:                      # fallback: label the actual endpoints
            ticks = sorted({round(lo, 2), round(hi, 2)})
        tickvals = [math.log10(v) for v in ticks]
        ticktext = [(f"{v:g}" if v >= 1 else f"{v:.2f}") for v in ticks]
        return tickvals, ticktext

    @staticmethod
    def _footprint_mask(x_vals, z_vals, XI, ZI):
        """Return a boolean grid (True = blank) marking cells with no real data
        nearby, so a section only paints where data exists. This reproduces the
        real ERT trapezoid (coverage narrowing with depth) and topographic tops
        instead of filling the whole rectangle. Distances are computed in
        range-normalized space so x and z scales don't dominate each other.
        For a full rectangular grid nothing is masked."""
        from scipy.spatial import cKDTree
        xr = np.ptp(x_vals) or 1.0
        zr = np.ptp(z_vals) or 1.0
        data = np.column_stack([(x_vals - x_vals.min()) / xr,
                                (z_vals - z_vals.min()) / zr])
        # typical data spacing (median nearest-neighbour distance)
        tree = cKDTree(data)
        nn, _ = tree.query(data, k=min(2, len(data)))
        spacing = np.median(nn[:, -1]) if data.shape[0] > 1 else 0.1
        thresh = max(spacing * 2.5, 0.04)
        grid = np.column_stack([(XI.ravel() - x_vals.min()) / xr,
                                (ZI.ravel() - z_vals.min()) / zr])
        dist, _ = tree.query(grid)
        return (dist > thresh).reshape(XI.shape)

    def plot_2d_pseudo(self, mask_footprint=False, ncontours=14, show_lines=True,
                       drill_point=None, vertical_exaggeration=2.0,
                       width=1000, max_height=460):
        x_col = self.standardized_cols['x']
        z_col = self.standardized_cols['depth']
        res_col = self.res_cols[0]
        temp_df = self.df.dropna(subset=[x_col, z_col, res_col]).copy()

        line_note = ""
        if 'y' in self.standardized_cols and self.df[self.standardized_cols['y']].nunique() > 1:
            y_col = self.standardized_cols['y']
            lines = np.sort(temp_df[y_col].unique())
            chosen = lines[len(lines) // 2]
            temp_df = temp_df[temp_df[y_col] == chosen]
            line_note = f" (line {y_col}={chosen})"

        temp_df['log_res'] = np.log10(temp_df[res_col])
        xv = temp_df[x_col].values
        zv = temp_df[z_col].values
        xi = np.linspace(xv.min(), xv.max(), 160)
        zi = np.linspace(zv.min(), zv.max(), 80)
        xi, zi = np.meshgrid(xi, zi)
        res_i = griddata((xv, zv), temp_df['log_res'].values, (xi, zi), method='cubic')

        # Paint only where data actually exists (trapezoid / topography).
        if mask_footprint:
            res_i[self._footprint_mask(xv, zv, xi, zi)] = np.nan

        tickvals, ticktext = self._nice_log_ticks(np.nanmin(temp_df['log_res']),
                                                   np.nanmax(temp_df['log_res']))

        fig = go.Figure(data=go.Contour(
            x=xi[0, :], y=zi[:, 0], z=res_i, colorscale='turbo',
            colorbar=dict(title='Resistivity (Ohm.m)', tickvals=tickvals, ticktext=ticktext),
            connectgaps=(not mask_footprint),
            ncontours=ncontours,
            line_width=(0.5 if show_lines else 0),
            contours=dict(coloring='fill')))
        self._add_drill_marker_2d(fig, drill_point)

        # --- keep the section at realistic proportions instead of stretching to
        # fill the container. We fix the data-aspect so 1 depth-unit = VE * (1
        # distance-unit) on screen, then size the figure to match. This stops the
        # shallow "magnified" look on wide, shallow sections.
        x_span = float(np.ptp(xv)) or 1.0
        z_span = float(np.ptp(zv)) or 1.0
        plot_w = width - 140                       # leave room for the colorbar
        plot_h = plot_w * (z_span / x_span) * vertical_exaggeration
        if plot_h > max_height:                    # cap very tall results
            scale = max_height / plot_h
            plot_h = max_height
            plot_w = plot_w * scale
        fig.update_layout(
            title=f"2D Resistivity Section{line_note}",
            xaxis_title=f"Distance ({x_col})",
            yaxis_title=f"{'Elevation' if self.depth_is_elevation else 'Depth'} ({z_col})",
            template="plotly_white",
            width=plot_w + 140, height=plot_h + 120,
            margin=dict(l=70, r=70, t=60, b=60))
        # lock the aspect: y scales to x by VE (so depth isn't exaggerated beyond VE)
        fig.update_yaxes(scaleanchor='x', scaleratio=(1.0 / vertical_exaggeration),
                         autorange=self._vertical_axis_kwargs(), constrain='domain')
        fig.update_xaxes(constrain='domain')
        return fig

    def _line_panel(self, sub, x_col, z_col, res_col, y_value):
        xv = sub[x_col].values
        zv = sub[z_col].values
        rv = np.log10(sub[res_col].values)
        xi = np.linspace(xv.min(), xv.max(), 60)
        zi = np.linspace(zv.min(), zv.max(), 30)
        XI, ZI = np.meshgrid(xi, zi)
        RI = griddata((xv, zv), rv, (XI, ZI), method='linear')
        if np.isnan(RI).any():
            RI = np.where(np.isnan(RI), np.nanmean(RI), RI)
        Zplot = ZI if self.depth_is_elevation else -ZI
        grid = pv.StructuredGrid(XI, np.full_like(XI, float(y_value)), Zplot)
        grid['Log_Resistivity'] = RI.ravel(order='F')
        return grid

    def _zsign(self, z_values):
        """Return plotting-Z: elevation used as-is, positive-down depth negated."""
        return np.asarray(z_values) if self.depth_is_elevation else -np.asarray(z_values)

    def _build_volume(self, temp_df, x_col, y_col, z_col, res_col):
        """Assemble a regular 3D ImageData volume of log-resistivity (for the
        combined volumetric render and orthogonal slicing)."""
        xs = np.sort(temp_df[x_col].unique())
        ys = np.sort(temp_df[y_col].unique())
        zs = np.sort(temp_df[z_col].unique())
        nx, ny, nz = len(xs), len(ys), len(zs)
        pivot = temp_df.set_index([x_col, y_col, z_col])[res_col]
        idx = pd.MultiIndex.from_product([xs, ys, zs], names=[x_col, y_col, z_col])
        vol = np.log10(pivot.reindex(idx).values.astype(float)).reshape(nx, ny, nz)
        if np.isnan(vol).any():
            vol = np.where(np.isnan(vol), np.nanmean(vol), vol)
        grid = pv.ImageData()
        grid.dimensions = vol.shape
        grid.origin = (xs.min(), ys.min(),
                       zs.min() if self.depth_is_elevation else -zs.max())
        grid.spacing = ((xs.max()-xs.min())/max(nx-1, 1),
                        (ys.max()-ys.min())/max(ny-1, 1),
                        (zs.max()-zs.min())/max(nz-1, 1))
        grid.point_data['Log_Resistivity'] = vol.flatten(order='F')
        return grid

    def build_3d(self, mode=None):
        x_col = self.standardized_cols['x']
        y_col = self.standardized_cols['y']
        z_col = self.standardized_cols['depth']
        res_col = self.res_cols[0]
        temp_df = self.df.dropna(subset=[x_col, y_col, z_col, res_col]).copy()
        log_all = np.log10(temp_df[res_col].values)
        clim = (float(np.nanmin(log_all)), float(np.nanmax(log_all)))
        sbar = dict(title='log10 Res (Ohm.m)')
        pl = pv.Plotter()

        render = mode or self.plot_types['3D']

        if render == 'volume':
            grid = self._build_volume(temp_df, x_col, y_col, z_col, res_col)
            pl.add_volume(grid, scalars='Log_Resistivity', cmap='turbo', clim=clim,
                          opacity='sigmoid', scalar_bar_args=sbar)
            pl.add_title("3D Resistivity Volume")

        if render == 'fence_diagram':
            for i, (line, sub) in enumerate(temp_df.groupby(y_col)):
                if len(sub) > 3:
                    panel = self._line_panel(sub, x_col, z_col, res_col, line)
                    pl.add_mesh(panel, scalars='Log_Resistivity', cmap='turbo', clim=clim,
                                show_scalar_bar=(i == 0), scalar_bar_args=sbar)
            pl.add_title("3D Fence Diagram")

        elif render == 'orthogonal_slices':
            xs = np.sort(temp_df[x_col].unique())
            ys = np.sort(temp_df[y_col].unique())
            zs = np.sort(temp_df[z_col].unique())
            nx, ny, nz = len(xs), len(ys), len(zs)
            is_regular = abs(nx * ny * nz - len(temp_df)) < max(5, 0.02 * len(temp_df))
            if is_regular:
                slices = self._build_volume(temp_df, x_col, y_col, z_col, res_col).slice_orthogonal()
            else:
                cloud = pv.PolyData(np.c_[temp_df[x_col].values, temp_df[y_col].values,
                                          self._zsign(temp_df[z_col].values)])
                cloud['Log_Resistivity'] = log_all
                slices = cloud.delaunay_3d().slice_orthogonal()
            pl.add_mesh(slices, scalars='Log_Resistivity', cmap='turbo', clim=clim,
                        scalar_bar_args=sbar)
            pl.add_title("3D Orthogonal Slices")

        else:
            # No point cloud: any non-volume/non-orthogonal case renders as a fence.
            for i, (line, sub) in enumerate(temp_df.groupby(y_col)):
                if len(sub) > 3:
                    panel = self._line_panel(sub, x_col, z_col, res_col, line)
                    pl.add_mesh(panel, scalars='Log_Resistivity', cmap='turbo', clim=clim,
                                show_scalar_bar=(i == 0), scalar_bar_args=sbar)
            pl.add_title("3D Fence Diagram")

        pl.add_axes()
        pl.show_grid()
        self._plotter_3d = pl
        return pl

    def _build_interpolated_volume(self, nx=50, ny=50, nz=40):
        """Build regularly sampled X/Y/Z/log10(res) grids for Plotly slice surfaces."""
        x_col = self.standardized_cols['x']
        y_col = self.standardized_cols['y']
        z_col = self.standardized_cols['depth']
        res_col = self.res_cols[0]
        temp_df = self.df.dropna(subset=[x_col, y_col, z_col, res_col]).copy()
        if temp_df.empty:
            raise ValueError('No usable XYZ/resistivity rows for 3D slice plot.')

        xv = temp_df[x_col].values.astype(float)
        yv = temp_df[y_col].values.astype(float)
        zv = temp_df[z_col].values.astype(float)
        rv = np.log10(temp_df[res_col].values.astype(float))

        xi = np.linspace(xv.min(), xv.max(), nx)
        yi = np.linspace(yv.min(), yv.max(), ny)
        zi = np.linspace(zv.min(), zv.max(), nz)
        XI, YI, ZI = np.meshgrid(xi, yi, zi, indexing='ij')
        points = np.column_stack([xv, yv, zv])
        sample = np.column_stack([XI.ravel(), YI.ravel(), ZI.ravel()])
        RI = griddata(points, rv, sample, method='linear')
        if np.isnan(RI).any():
            RI_near = griddata(points, rv, sample, method='nearest')
            RI = np.where(np.isnan(RI), RI_near, RI)
        RI = RI.reshape(XI.shape)

        # Plot depth positive-down as negative Z to match typical 3D section views.
        Z_plot = ZI if self.depth_is_elevation else -ZI
        return {
            'xi': xi,
            'yi': yi,
            'zi': zi,
            'XI': XI,
            'YI': YI,
            'ZI': ZI,
            'Z_plot': Z_plot,
            'RI': RI,
            'clim': (float(np.nanmin(RI)), float(np.nanmax(RI))),
        }

    def plot_3d_orthogonal_slices(self, nx=50, ny=50, nz=40):
        """Interactive Plotly HTML orthogonal slices (XY + XZ + YZ), styled like
        the survey 3D log10-resistivity slice view."""
        if not (
            'x' in self.standardized_cols
            and 'y' in self.standardized_cols
            and 'depth' in self.standardized_cols
            and self.res_cols
        ):
            return None

        vol = self._build_interpolated_volume(nx=nx, ny=ny, nz=nz)
        xi, yi, zi = vol['xi'], vol['yi'], vol['zi']
        XI, YI, Z_plot, RI = vol['XI'], vol['YI'], vol['Z_plot'], vol['RI']
        cmin, cmax = vol['clim']
        tickvals, ticktext = self._nice_log_ticks(cmin, cmax)

        ix = len(xi) // 2
        iy = len(yi) // 2
        iz = len(zi) // 2

        colorbar = dict(
            title='log10 Res (Ohm.m)',
            tickvals=tickvals,
            ticktext=ticktext,
            len=0.75,
            thickness=18,
        )
        surface_kwargs = dict(
            colorscale='Turbo',
            cmin=cmin,
            cmax=cmax,
            showscale=False,
            opacity=1.0,
            hovertemplate=(
                'X=%{x:.2f}<br>Y=%{y:.2f}<br>Z=%{z:.2f}'
                '<br>log10 Res=%{surfacecolor:.2f}<extra></extra>'
            ),
        )

        # Horizontal (constant depth) slice
        z_h = Z_plot[:, :, iz]
        r_h = RI[:, :, iz]
        # Vertical slice constant Y
        x_vy = XI[:, iy, :]
        y_vy = YI[:, iy, :]
        z_vy = Z_plot[:, iy, :]
        r_vy = RI[:, iy, :]
        # Vertical slice constant X
        x_vx = XI[ix, :, :]
        y_vx = YI[ix, :, :]
        z_vx = Z_plot[ix, :, :]
        r_vx = RI[ix, :, :]

        fig = go.Figure()
        fig.add_trace(go.Surface(
            x=XI[:, :, iz], y=YI[:, :, iz], z=z_h, surfacecolor=r_h,
            name='Z slice', **surface_kwargs,
        ))
        fig.add_trace(go.Surface(
            x=x_vy, y=y_vy, z=z_vy, surfacecolor=r_vy,
            name='Y slice', **surface_kwargs,
        ))
        fig.add_trace(go.Surface(
            x=x_vx, y=y_vx, z=z_vx, surfacecolor=r_vx,
            name='X slice', showscale=True, colorbar=colorbar,
            colorscale='Turbo', cmin=cmin, cmax=cmax, opacity=1.0,
            hovertemplate=(
                'X=%{x:.2f}<br>Y=%{y:.2f}<br>Z=%{z:.2f}'
                '<br>log10 Res=%{surfacecolor:.2f}<extra></extra>'
            ),
        ))

        z_title = 'Elevation' if self.depth_is_elevation else 'Depth (negative down)'
        fig.update_layout(
            title='3D Orthogonal Resistivity Slices',
            template='plotly_white',
            paper_bgcolor='white',
            plot_bgcolor='white',
            margin=dict(l=0, r=0, t=50, b=0),
            scene=dict(
                xaxis_title='X Axis',
                yaxis_title='Y Axis',
                zaxis_title='Z Axis',
                aspectmode='data',
                xaxis=dict(backgroundcolor='white', gridcolor='#d0d0d0', showbackground=True),
                yaxis=dict(backgroundcolor='white', gridcolor='#d0d0d0', showbackground=True),
                zaxis=dict(backgroundcolor='white', gridcolor='#d0d0d0', showbackground=True),
                camera=dict(eye=dict(x=1.55, y=1.55, z=0.85)),
            ),
            legend=dict(orientation='h', yanchor='bottom', y=1.02, x=0),
            annotations=[
                dict(
                    text=z_title,
                    showarrow=False,
                    xref='paper',
                    yref='paper',
                    x=0.01,
                    y=0.01,
                    font=dict(size=11, color='#555'),
                )
            ],
        )
        return fig

    def _display_3d(self):
        pl = self._plotter_3d
        if pl is None:
            return
        try:
            pl.show(jupyter_backend='html')
            return
        except Exception:
            pass
        try:
            from IPython.display import HTML, display
            if self._html_3d is None:
                self._html_3d = "3d_resistivity_model.html"
                pl.export_html(self._html_3d)
            display(HTML(filename=self._html_3d))
        except Exception as e:
            print(f"3D could not be shown inline ({e}). Open '{self._html_3d}' to view it.")

    def render_3d(self, mode='volume', show=True,
                  export_html=False, html_name="3d_volume.html"):
        """Convenience: render a specific 3D style (e.g. 'volume', 'fence_diagram',
        'orthogonal_slices') on demand. Handy for going fence -> combined volume
        on the same dataset."""
        pl = self.build_3d(mode=mode)
        if export_html:
            pl.export_html(html_name)
            self._html_3d = html_name
        if show:
            self._display_3d()
        return pl

    def display_results(self, results):
        for key in ['1D', '2D', 'Fallback']:
            fig = results.get(key)
            if fig is not None:
                fig.show()
        if results.get('3D') is not None:
            self._display_3d()

    # Resistivity class thresholds (Ohm-m) for basement-style lithostrata labels.
    # Tunable constants used by build_survey_report().
    RES_CLASS_LOW = 300.0
    RES_CLASS_MID = 1000.0
    RES_CLASS_HIGH = 3000.0
    DEFAULT_OBJECTIVES = [
        'Carrying out a hydrogeologic reconnaissance survey involving rock identification, structural mapping and static water level measurements from existing wells/boreholes around the area with a view to locate suitable site(s) for the geophysical survey.',
        'Delineating near-surface geologic structures such as faults and fractured zones with thick overburden that is favorable to groundwater accumulation and movement.',
        'Delineating the geoelectric sequence beneath the depth sounding stations and determining the geoelectric parameters.',
        'Identification of the aquifer units and determination of their depth and lateral extent.',
        'Evaluating, based on the above, the groundwater potential of the study area and the feasibility of development.',
    ]
    DEFAULT_CAUTIONS = [
        'It is difficult to precisely predict borehole yield until the hole is drilled and pump tested.',
        'Geophysical/hydrogeological survey detects likely presence of water depending on fracture interconnectivity; the risk of an abortive borehole cannot be overruled.',
        'Borehole drilling should be supervised by an experienced hydrogeologist or certified driller.',
        'Keep the borehole far from septic tanks; case, gravel-pack and grout appropriately to avoid contamination.',
    ]

    @staticmethod
    def _meta_get(metadata, *keys, default=None):
        if not metadata:
            return default
        for key in keys:
            value = metadata.get(key)
            if value is not None and value != '':
                return value
        return default

    def _value_unit(self):
        """Prefer resistivity (Ohm-m); fall back to millivolt-like columns if present."""
        if self.res_cols:
            sample = str(self.res_cols[0]).lower()
            if any(token in sample for token in ('mv', 'millivolt', 'milli')):
                return 'mV'
        return 'Ohm-m'

    def _classify_resistivity(self, value):
        if value is None or not np.isfinite(value):
            return 'Undetermined material', None
        if value < self.RES_CLASS_LOW:
            return 'Fractured rock', 'Possibly aquiferous'
        if value < self.RES_CLASS_MID:
            return 'Slightly fractured / weathered rock', 'Possibly aquiferous'
        if value < self.RES_CLASS_HIGH:
            return 'Fresh rock', None
        return 'Topsoil/lateritic overburden', None

    def _depth_series(self, frame):
        depth_col = self.standardized_cols.get('depth')
        if depth_col is None:
            return None
        depths = frame[depth_col].astype(float)
        if self.depth_is_elevation:
            # Convert elevation (up-positive) to positive-down depth from surface.
            surface = depths.max()
            return surface - depths
        return depths

    def _build_layers_for_frame(self, frame, value_col, unit, n_bins=8):
        depths = self._depth_series(frame)
        if depths is None:
            return []

        values = frame[value_col].astype(float)
        valid = depths.notna() & values.notna() & np.isfinite(depths) & np.isfinite(values)
        depths = depths[valid]
        values = values[valid]
        if len(depths) < 2:
            return []

        d_min, d_max = float(depths.min()), float(depths.max())
        if d_max <= d_min:
            return []

        edges = np.linspace(d_min, d_max, n_bins + 1)
        raw_layers = []
        for i in range(len(edges) - 1):
            lo, hi = float(edges[i]), float(edges[i + 1])
            mask = (depths >= lo) & (depths <= hi if i == len(edges) - 2 else depths < hi)
            if not mask.any():
                continue
            median_val = float(np.nanmedian(values[mask]))
            litho, remarks = self._classify_resistivity(median_val)
            raw_layers.append({
                'depthFrom': round(lo, 1),
                'depthTo': round(hi, 1),
                'value': round(median_val, 1),
                'unit': unit,
                'inferredLithostrata': litho,
                'remarks': remarks,
                '_class': litho,
            })

        if not raw_layers:
            return []

        # Merge contiguous bins that share the same lithostrata class.
        merged = [raw_layers[0].copy()]
        for layer in raw_layers[1:]:
            prev = merged[-1]
            if layer['_class'] == prev['_class']:
                prev['depthTo'] = layer['depthTo']
                prev['value'] = round((prev['value'] + layer['value']) / 2.0, 1)
                if layer['remarks'] and not prev['remarks']:
                    prev['remarks'] = layer['remarks']
            else:
                merged.append(layer.copy())

        for layer in merged:
            layer.pop('_class', None)
        return merged

    def _build_profiles(self):
        if self.df is None or not self.res_cols:
            return []

        value_col = self.res_cols[0]
        unit = self._value_unit()
        y_col = self.standardized_cols.get('y')
        profiles = []

        if y_col is not None:
            for idx, (line_id, group) in enumerate(self.df.groupby(y_col), start=1):
                layers = self._build_layers_for_frame(group, value_col, unit)
                if not layers:
                    continue
                profiles.append({
                    'name': f'Profile {idx} ({line_id})',
                    'lineId': str(line_id),
                    'layers': layers,
                })
        else:
            layers = self._build_layers_for_frame(self.df, value_col, unit)
            if layers:
                profiles.append({
                    'name': 'Profile 1',
                    'lineId': None,
                    'layers': layers,
                })

        return profiles

    def _build_conclusion(self, profiles):
        aquiferous = []
        recommended = []
        aquiferous_thickness = 0.0
        overburden = None

        for profile in profiles:
            layers = profile.get('layers') or []
            if layers and overburden is None:
                overburden = layers[0].get('depthTo')
            for layer in layers:
                if layer.get('remarks') == 'Possibly aquiferous':
                    thickness = float(layer['depthTo']) - float(layer['depthFrom'])
                    aquiferous_thickness += max(thickness, 0.0)
                    aquiferous.append((profile, layer, thickness))

        feasibility = len(aquiferous) > 0
        if aquiferous_thickness >= 40:
            yield_expectation = 'MODERATE TO GOOD YIELD'
        elif aquiferous_thickness >= 15:
            yield_expectation = 'LOW TO MODERATE YIELD'
        elif feasibility:
            yield_expectation = 'LOW YIELD'
        else:
            yield_expectation = 'UNCERTAIN / LOW POTENTIAL'

        # Prefer the thickest aquiferous band as recommended station.
        aquiferous.sort(key=lambda item: item[2], reverse=True)
        recommended_drill_depth = None
        seen_stations = set()
        for profile, layer, _thickness in aquiferous:
            if profile['name'] not in seen_stations:
                recommended.append(profile['name'])
                seen_stations.add(profile['name'])
            if recommended_drill_depth is None:
                recommended_drill_depth = float(layer['depthTo'])
            if len(recommended) >= 3:
                break

        if recommended_drill_depth is None and profiles:
            last_layer = profiles[0]['layers'][-1]
            recommended_drill_depth = float(last_layer['depthTo'])
            recommended = [profiles[0]['name']]

        narrative = (
            'Based on the field observation and the interpretation of the data obtained, '
            f"borehole drilling within the studied area is {'feasible' if feasibility else 'uncertain'}. "
            f'The groundwater potential is expected to be of {yield_expectation}.'
        )
        if recommended:
            narrative += (
                f" {', '.join(recommended)} appear(s) most favourable within the studied area. "
                'The water-bearing horizon is interpreted as weathered and/or fractured basement material.'
            )
        if recommended_drill_depth is not None:
            narrative += (
                f' A borehole drilled to approximately {recommended_drill_depth:.0f} m '
                f"(estimated overburden ~{overburden or 10:.0f} m) is recommended so that both the "
                'weathered layer and underlying fractured basement are fully penetrated.'
            )

        return {
            'feasibility': feasibility,
            'yieldExpectation': yield_expectation,
            'recommendedStations': recommended,
            'recommendedDrillDepthM': (
                round(recommended_drill_depth, 1) if recommended_drill_depth is not None else None
            ),
            'overburdenEstimateM': round(float(overburden), 1) if overburden is not None else None,
            'narrative': narrative,
            'cautions': list(self.DEFAULT_CAUTIONS),
        }

    def build_survey_report(self, metadata=None):
        """Build sample2.docx-shaped structured report JSON from pipeline data + metadata."""
        metadata = metadata or {}
        location_name = self._meta_get(metadata, 'locationName', 'location', default=None)
        client = self._meta_get(metadata, 'client', default=None)
        reported_by = self._meta_get(
            metadata,
            'reportedBy',
            default='GEOTEK WATER SOLUTIONS LTD, 2ND FLOOR TADOW HOUSE, RAYFIELD, JOS, PLATEAU STATE, NIGERIA.',
        )
        report_date = self._meta_get(metadata, 'reportDate', default=None)
        latitude = self._meta_get(metadata, 'latitude', default=None)
        longitude = self._meta_get(metadata, 'longitude', default=None)
        accessibility = self._meta_get(
            metadata,
            'accessibilityNotes',
            default='The access roads are motorable during the dry and raining seasons.',
        )
        geology = self._meta_get(metadata, 'geologyNarrative', default=None)
        instrumentation = self._meta_get(
            metadata,
            'instrumentation',
            default='Geo-electric resistivity investigation using Vertical Electrical Sounding (VES) / resistivity profiling as supported by the uploaded dataset.',
        )
        field_technique = self._meta_get(
            metadata,
            'fieldTechnique',
            default='Geological and hydrogeologic mapping followed by geo-electric investigation of the prospective site.',
        )

        try:
            latitude = float(latitude) if latitude is not None else None
        except (TypeError, ValueError):
            latitude = None
        try:
            longitude = float(longitude) if longitude is not None else None
        except (TypeError, ValueError):
            longitude = None

        profiles = self._build_profiles()
        conclusion = self._build_conclusion(profiles)

        intro_location = location_name or 'the client site'
        introduction_narrative = (
            'The importance of groundwater as a supply source to socio-economic development is tremendous, '
            'particularly where surface water development is not economically feasible. '
            f'This hydrogeophysical survey was carried out at {intro_location} to delineate near-surface '
            'geologic structures favourable to groundwater accumulation and to evaluate drilling feasibility.'
        )

        return {
            'cover': {
                'title': 'HYDROGEOPHYSICAL SURVEY REPORT',
                'locationName': location_name,
                'client': client,
                'reportedBy': reported_by,
                'reportDate': report_date,
            },
            'introduction': {
                'narrative': introduction_narrative,
                'objectives': list(self.DEFAULT_OBJECTIVES),
            },
            'location': {
                'address': location_name,
                'latitude': latitude,
                'longitude': longitude,
                'accessibilityNotes': accessibility,
            },
            'geology': {
                'narrative': geology,
            },
            'methodology': {
                'fieldTechnique': field_technique,
                'instrumentation': instrumentation,
            },
            'profiles': profiles,
            'conclusion': conclusion,
        }

    def run_pipeline(self, filepath, show=True, export_3d_html=True,
                     html_name="3d_resistivity_model.html", drill_point=None,
                     metadata=None):
        self.load_file(filepath)
        self.detect_and_transform_columns()
        self.clean_data()
        self.evaluate_and_route()

        results = {}
        if self.plot_capabilities['1D']:
            results['1D'] = self.plot_1d()
        if self.plot_capabilities['2D']:
            results['2D'] = self.plot_2d_pseudo(drill_point=drill_point)
        if self.plot_capabilities['3D']:
            # Plotly orthogonal-slice HTML (interactive, web-friendly).
            try:
                fig_3d = self.plot_3d_orthogonal_slices()
                if fig_3d is not None:
                    results['3DPlotly'] = fig_3d
                    if export_3d_html:
                        fig_3d.write_html(html_name, include_plotlyjs='cdn')
                        self._html_3d = html_name
                        results['3D'] = html_name
                        print(f"3D orthogonal-slice HTML exported to: {html_name}")
            except Exception as error:
                print(f"Plotly 3D slice export skipped due to error: {error}")

            # Optional PyVista export alongside Plotly when available.
            try:
                pl = self.build_3d()
                if export_3d_html:
                    pv_html = (
                        html_name.replace('.html', '_pyvista.html')
                        if str(html_name).endswith('.html')
                        else f'{html_name}_pyvista.html'
                    )
                    pl.export_html(pv_html)
                    results['3DPyVista'] = pv_html
                    print(f"3D PyVista model exported for web to: {pv_html}")
                else:
                    results['3DPyVista'] = pl
            except Exception as error:
                print(f"PyVista 3D export skipped due to error: {error}")
        if self.plot_capabilities['Fallback']:
            results['Fallback'] = self.plot_fallback_graph()

        results['report'] = self.build_survey_report(metadata)

        if show:
            self.display_results(results)
        return results
