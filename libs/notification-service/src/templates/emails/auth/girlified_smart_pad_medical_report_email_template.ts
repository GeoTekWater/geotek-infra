export const geotek_water_monitoring_report_email_html_content = (
  markdownContent: string,
) => {
  return `<!DOCTYPE html>
<html dir="ltr" lang="en">
<head>
  <meta charset="UTF-8">
  <meta content="width=device-width, initial-scale=1" name="viewport">
  <meta name="x-apple-disable-message-reformatting">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta content="telephone=no" name="format-detection">
  <link href="https://fonts.googleapis.com/css2?family=Barlow&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Montserrat&display=swap" rel="stylesheet">
  <style>
    body {
      margin: 0; padding: 0;
      background-color: #FFFFFF;
      font-family: 'Barlow', sans-serif;
    }
    .wrapper {
      background-color: #efefef;
      padding: 50px 0;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 15px;
    }
    .logo{
      padding: 20px 0;
      display: block;
      margin: 0 auto;
      width: auto;
      height: 60px;
    }
    .content {
      padding: 20px;
      background-color: #fdfdfe;
      color: #1C3B4E;
      line-height: 1.6;
    }
    .content h1, .content h2, .content h3 {
      color: #1C3B4E;
    }
    .content a {
      color: #4895ef;
      text-decoration: none;
    }
    .footer {
      padding: 20px;
      text-align: center;
      font-size: 14px;
      color: #1C3B4E;
    }
    @media only screen and (max-width: 600px) {
      .wrapper { padding: 0; }
      .container { border-radius: 0; }
      .content { padding: 15px; }
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <img class="logo" src="https://geotekwater.com/wp-content/uploads/2022/10/Geo_blue_and_white-removebg-preview-300x134.png" alt="GeoTek Water Solutions"/>
      <div class="content">
        ${markdownContent}
      </div>
      <div class="footer">
        <p><strong>GeoTek Water Solutions</strong></p>
        <p>Real-time water infrastructure monitoring for cleaner, safer water access across sub-Saharan Africa.</p>
        <p><a href="https://play.google.com/store/apps/details?id=com.geotek.watersolutions">Download the GeoTek app</a></p>
      </div>
    </div>
  </div>
</body>
</html>`;
};

/** @deprecated Use geotek_water_monitoring_report_email_html_content */
export const girlified_smart_pad_medical_report_email_html_content =
  geotek_water_monitoring_report_email_html_content;
