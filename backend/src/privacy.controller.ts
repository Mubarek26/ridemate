import { Controller, Get, Header } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator';

const PRIVACY_POLICY_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Privacy Policy — RideMate</title>
    <style>
      :root {
        --emerald: #0d6e52;
        --emerald-dark: #094f3b;
        --emerald-light: #e6f4ef;
        --bg: #f7f9f8;
        --surface: #ffffff;
        --text: #111827;
        --muted: #4b5563;
        --border: #e5e7eb;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: var(--bg);
        color: var(--text);
        line-height: 1.65;
      }
      header {
        background: linear-gradient(135deg, var(--emerald-dark), var(--emerald));
        color: #ffffff;
        padding: 40px 20px;
      }
      .wrap {
        max-width: 820px;
        margin: 0 auto;
      }
      .badge {
        display: inline-block;
        padding: 4px 12px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.16);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      h1 {
        margin: 12px 0 6px;
        font-size: 30px;
        line-height: 1.2;
      }
      .updated {
        margin: 0;
        font-size: 14px;
        opacity: 0.88;
      }
      main {
        padding: 28px 20px 56px;
      }
      .card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 16px;
        padding: 28px;
      }
      h2 {
        margin: 26px 0 8px;
        font-size: 19px;
        color: var(--emerald-dark);
      }
      h2:first-child {
        margin-top: 0;
      }
      p, li {
        color: var(--muted);
        font-size: 15px;
      }
      ul {
        padding-left: 20px;
        margin: 8px 0 14px;
      }
      li {
        margin-bottom: 6px;
      }
      .callout {
        background: var(--emerald-light);
        border-left: 4px solid var(--emerald);
        padding: 12px 16px;
        border-radius: 8px;
        margin: 16px 0;
        color: var(--emerald-dark);
        font-size: 14px;
      }
      a {
        color: var(--emerald);
        font-weight: 600;
      }
      footer {
        margin-top: 24px;
        font-size: 13px;
        color: var(--muted);
        text-align: center;
      }
    </style>
  </head>
  <body>
    <header>
      <div class="wrap">
        <span class="badge">RideMate Legal</span>
        <h1>Privacy Policy</h1>
        <p class="updated">Effective Date: December 10, 2026</p>
      </div>
    </header>
    <main>
      <div class="wrap">
        <div class="card">
          <h2>1. Overview</h2>
          <p>
            RideMate ("we", "our", or "us") operates the RideMate mobile application to help
            commuters and travelers in Ethiopia find shared rides heading the same way and split
            ride-hailing fares transparently in ETB. This Privacy Policy explains what information we
            collect, how we use it, and your rights.
          </p>

          <h2>2. Information We Collect</h2>
          <ul>
            <li>
              <strong>Account &amp; Profile Information:</strong> Your mobile phone number, full
              name, optional gender (used only when filtering or joining women-only rides),
              optional profile photo, and selected app language (English or Amharic).
            </li>
            <li>
              <strong>Location &amp; Route Information:</strong> Pickup and drop-off coordinates and
              labels you enter for searches, posted trips, saved places, and commute alerts. If you
              grant foreground location permission, we use your approximate/current device location
              to center the map and show nearby open rides. We do <strong>not</strong> track
              background location.
            </li>
            <li>
              <strong>Trip, Chat &amp; Safety Data:</strong> Messages sent in trip chats, shared
              ride-hailing vehicle details entered by the booker (ride app, car model, color, plate
              number), fare-split confirmations, rider ratings, safety reports, and user blocks.
            </li>
            <li>
              <strong>Device &amp; Notification Tokens:</strong> Push notification tokens (via Expo
              Push Service) so we can notify you about trip requests, chat messages, and route
              alerts.
            </li>
          </ul>

          <div class="callout">
            <strong>No Card or Bank Details:</strong> RideMate calculates each rider&apos;s ETB
            share only. Riders pay their share directly to the trip booker in cash or mobile
            money—RideMate never collects credit card, debit card, or bank account credentials.
          </div>

          <h2>3. How We Use Your Information</h2>
          <ul>
            <li>Authenticate your account and keep your session secure.</li>
            <li>Match you with nearby riders traveling along similar pickup and drop-off routes.</li>
            <li>Enable real-time trip chat and phone coordination among accepted trip members.</li>
            <li>Send trip status updates, join-request alerts, and commute route notifications.</li>
            <li>Protect community safety by investigating reports, enforcing bans, and displaying aggregated rider stats (rating average, completed trips, and no-show counts).</li>
          </ul>

          <h2>4. How Information Is Shared</h2>
          <ul>
            <li>
              <strong>With Other RideMate Riders:</strong> Your display name, profile photo,
              rating summary, and trip route are visible to users viewing or matching your trip.
              Your phone number is shared only with accepted members of the same trip so you can
              coordinate pickup.
            </li>
            <li>
              <strong>Service Providers:</strong> We rely on trusted infrastructure providers to
              operate the app—including PostgreSQL database hosting, Render cloud hosting, Expo Push
              Notifications, SMS OTP delivery (when enabled), and OpenStreetMap / Nominatim
              geocoding services.
            </li>
            <li>
              <strong>Legal &amp; Safety Compliance:</strong> We may disclose information when
              required by law or to prevent fraud, abuse, or harm. We never sell your personal data.
            </li>
          </ul>

          <h2>5. Data Retention &amp; Account Deletion</h2>
          <p>
            We retain your account and trip history while your account remains active or as needed
            to maintain platform safety records and resolve disputes. You may request deletion of
            your account and associated personal data at any time by emailing
            <a href="mailto:mezid58@gmail.com">mezid58@gmail.com</a> from your registered contact
            or including your registered phone number. We will process verified deletion requests
            within a reasonable timeframe.
          </p>

          <h2>6. Security</h2>
          <p>
            All communication between the RideMate app and our servers is encrypted in transit
            using HTTPS/TLS, and authentication tokens are stored using platform secure storage on
            your device.
          </p>

          <h2>7. Children&apos;s Privacy</h2>
          <p>
            RideMate is intended for adults (18 years and older) and is not directed at children.
            If we learn that a minor has created an account, we will promptly remove it.
          </p>

          <h2>8. Contact Us</h2>
          <p>
            If you have any questions about this Privacy Policy or your data, please contact us at
            <a href="mailto:mezid58@gmail.com">mezid58@gmail.com</a>.
          </p>
        </div>
        <footer>&copy; 2026 RideMate. All rights reserved.</footer>
      </div>
    </main>
  </body>
</html>`;

@Controller('privacy')
export class PrivacyController {
  @Public()
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  getPrivacyPolicy(): string {
    return PRIVACY_POLICY_HTML;
  }
}
