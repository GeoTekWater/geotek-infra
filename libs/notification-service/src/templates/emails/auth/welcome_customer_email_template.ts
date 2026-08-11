export const welcome_customer_email_html_content = (customerName: string) => {
  return `
<!DOCTYPE html>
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
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      width: 100%;
      height: 100%;
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
      background-color: #FFFFFF;
      font-family: 'Barlow', sans-serif;
      color: #1C3B4E;
    }

    .wrapper {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
    }

    .content {
      padding: 20px;
      background-color: #fdfdfe;
    }

    .header {
      text-align: center;
      margin-bottom: 20px;
    }

    .logo {
      width: 60px;
      height: 60px;
      margin: 0 auto;
      display: block;
    }

    .welcome-title {
      font-size: 22px;
      line-height: 55.2px;
      font-weight: bold;
      margin: 10px 0;
    }

    .message {
      font-size: 18px;
      line-height: 27px;
      margin: 15px 0;
    }

    .benefits-list {
      padding-left: 40px;
      margin: 15px 0;
    }

    .benefits-list li {
      margin-bottom: 15px;
      font-size: 18px;
      line-height: 27px;
    }

    .footer {
      background-color: #ffffff;
      padding-bottom: 20px;
      text-align: center;
      border-bottom-left-radius: 15px;
      border-bottom-right-radius: 15px;
    }

    .social-links {
      margin: 20px 0;
    }

    .social-links a {
      margin: 0 10px;
      display: inline-block;
    }

    .social-links img {
      width: 24px;
      height: 24px;
    }

    .contact-info {
      font-size: 14px;
      line-height: 21px;
      margin: 10px 0;
    }

    .contact-info a {
      color: #4895ef;
      text-decoration: none;
    }

    .privacy-link {
      color: #1C3B4E;
      text-decoration: none;
      font-weight: bold;
    }

    @media only screen and (max-width: 600px) {
      .wrapper {
        width: 100%;
      }
      
      .content {
        padding: 15px;
      }
      
      .welcome-title {
        font-size: 22px;
        line-height: 40px;
      }
      
      .message {
        font-size: 16px;
        line-height: 24px;
      }
      
      .benefits-list li {
        font-size: 16px;
        line-height: 24px;
      }
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="content">
      <div class="header">
        <img src="https://geotekwater.com/wp-content/uploads/2022/10/Geo_blue_and_white-removebg-preview-300x134.png" alt="GeoTek Water Solutions" class="logo" style="width: auto; height: 60px;">
        <h1 class="welcome-title">Welcome to GeoTek Water Solutions</h1>
      </div>
      
      <div class="message">
        Hello ${customerName},
           <br><br>
        Welcome to <strong>GeoTek Water Solutions</strong>! Our integrated mobile app is designed for real-time monitoring of water infrastructure. Using IoT sensors installed on water systems, you can access data on water quality and infrastructure performance directly from your device.
        <br><br>
        <strong>With GeoTek, you can:</strong>
      </div>
      
      <ul class="benefits-list">
        <li>Monitor borehole functionality and water availability in real time.</li>
        <li>Receive smart alerts about water level changes, maintenance updates, and other critical insights.</li>
        <li>Locate and monitor nearby boreholes with precise map-based tools.</li>
        <li>Track water quality and infrastructure performance through live sensor readings.</li>
      </ul>
      
       <div class="message">
        We are committed to improving clean water access and reducing waterborne disease risks in communities across sub-Saharan Africa. By 2030, GeoTek aims to serve over 5 million people.
        <br><br>
        Best regards,
        <br>
        Team GeoTek Water Solutions
      </div>
    </div>
    
    <div class="footer">
      <div class="social-links">
       <a target="_blank" href="" style="mso-line-height-rule:exactly;text-decoration:underline;color:#1C3B4E;font-size:14px">
          <img title="Facebook" src="https://fryrscb.stripocdn.email/content/assets/img/social-icons/rounded-black/facebook-rounded-black.png" alt="Fb" width="24" height="24" style="display:block;font-size:18px;border:0;outline:none;text-decoration:none">
        </a>
        <a target="_blank" href="" style="mso-line-height-rule:exactly;text-decoration:underline;color:#1C3B4E;font-size:14px">
          <img title="X" src="https://fryrscb.stripocdn.email/content/assets/img/social-icons/rounded-black/x-rounded-black.png" alt="X" width="24" height="24" style="display:block;font-size:18px;border:0;outline:none;text-decoration:none">
        </a>
        <a target="_blank" href="" style="mso-line-height-rule:exactly;text-decoration:underline;color:#1C3B4E;font-size:14px">
          <img title="LinkedIn" src="https://fryrscb.stripocdn.email/content/assets/img/social-icons/rounded-black/linkedin-rounded-black.png" alt="In" width="24" height="24" style="display:block;font-size:18px;border:0;outline:none;text-decoration:none">
        </a>
      </div>

      <div class="contact-info">
        For assistance, contact <strong><a href="mailto:geotekwater@gmail.com">geotekwater@gmail.com</a></strong>
      </div>

      <div class="contact-info">
        <a href="https://play.google.com/store/apps/details?id=com.geotek.watersolutions" class="privacy-link">Download the GeoTek app</a>
      </div>
      
      <div class="contact-info">
        <a href="https://geotekwater.com/" class="privacy-link">Privacy policy</a>
      </div>
    </div>
  </div>
</body>
</html>
`;
};
