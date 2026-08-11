import importlib.util
import json
import os
import shutil
import sys
from pathlib import Path


def load_pipeline_module(pipeline_path: str):
    spec = importlib.util.spec_from_file_location("advanced_resistivity_pipeline", pipeline_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load python pipeline from: {pipeline_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def export_plot_artifact(fig, artifact_key: str, output_dir: str):
    base = Path(output_dir) / artifact_key
    warnings = []

    try:
        png_path = str(base.with_suffix(".png"))
        fig.write_image(png_path)
        return {
            "artifactKey": artifact_key,
            "filePath": png_path,
            "fileName": Path(png_path).name,
            "mimeType": "image/png",
        }, warnings
    except Exception as error:
        warnings.append(
            f"{artifact_key}: PNG export unavailable ({error}); falling back to HTML export."
        )

    html_path = str(base.with_suffix(".html"))
    fig.write_html(html_path)
    return {
        "artifactKey": artifact_key,
        "filePath": html_path,
        "fileName": Path(html_path).name,
        "mimeType": "text/html",
    }, warnings


def main():
    payload = json.loads(sys.stdin.read())
    pipeline_path = payload["pipelinePath"]
    filepath = payload["inputFilePath"]
    output_dir = payload["outputDir"]
    drill_point = payload.get("drillPoint")
    metadata = payload.get("metadata") or {}

    Path(output_dir).mkdir(parents=True, exist_ok=True)

    # Keep pipeline print() noise on stderr so stdout stays pure JSON for Nest.
    original_stdout = sys.stdout
    sys.stdout = sys.stderr
    try:
        module = load_pipeline_module(pipeline_path)
        pipeline = module.AdvancedResistivityPipeline()
        results = pipeline.run_pipeline(
            filepath,
            show=False,
            export_3d_html=True,
            html_name=str(Path(output_dir) / "plot3d.html"),
            drill_point=drill_point,
            metadata=metadata,
        )

        warnings = []
        generated_files = []

        for key, artifact_key in [("1D", "plot1d"), ("2D", "plot2d"), ("Fallback", "fallbackPlot")]:
            fig = results.get(key)
            if fig is None:
                continue
            artifact, extra_warnings = export_plot_artifact(fig, artifact_key, output_dir)
            generated_files.append(artifact)
            warnings.extend(extra_warnings)

        artifact_3d = results.get("3D")
        if isinstance(artifact_3d, str) and os.path.exists(artifact_3d):
            target = str(Path(output_dir) / Path(artifact_3d).name)
            if os.path.abspath(artifact_3d) != os.path.abspath(target):
                shutil.copyfile(artifact_3d, target)
            generated_files.append(
                {
                    "artifactKey": "plot3dHtml",
                    "filePath": target,
                    "fileName": Path(target).name,
                    "mimeType": "text/html",
                }
            )

        artifact_3d_pv = results.get("3DPyVista")
        if isinstance(artifact_3d_pv, str) and os.path.exists(artifact_3d_pv):
            target = str(Path(output_dir) / Path(artifact_3d_pv).name)
            if os.path.abspath(artifact_3d_pv) != os.path.abspath(target):
                shutil.copyfile(artifact_3d_pv, target)
            generated_files.append(
                {
                    "artifactKey": "plot3dPyVistaHtml",
                    "filePath": target,
                    "fileName": Path(target).name,
                    "mimeType": "text/html",
                }
            )

        response = {
            "summary": {
                "standardizedColumns": pipeline.standardized_cols,
                "resistivityColumns": pipeline.res_cols,
                "depthConvention": "elevation" if pipeline.depth_is_elevation else "depth",
                "rowCount": int(len(pipeline.df)) if pipeline.df is not None else 0,
                "plotCapabilities": pipeline.plot_capabilities,
                "plotTypes": pipeline.plot_types,
            },
            "report": results.get("report"),
            "generatedFiles": generated_files,
            "warnings": warnings,
        }
    finally:
        sys.stdout = original_stdout

    original_stdout.write(json.dumps(response))


if __name__ == "__main__":
    main()
