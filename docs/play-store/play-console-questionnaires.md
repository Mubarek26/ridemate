# RideMate — Google Play Console Questionnaires & Data Safety Guide

## 1. Package Name & Basic App Setup
- **Package name (Application ID):** `com.addisridemate.app`
- **App name:** `RideMate`
- **App or game:** `App`
- **Free or paid:** `Free`
- **Default language:** `English (United States)`

---

## 2. App Content Questionnaires

### Privacy Policy
- **Privacy policy URL:** `https://ridemate-hqvi.onrender.com/privacy`

### App Access *(Restricted access)*
- **Are parts of your app restricted?** `All or some functionality is restricted` *(login is required before browsing or posting rides)*
- **Instructions for Google Reviewers (`+ Add instructions`):**
  - **Name:** `Reviewer Test Login`
  - **Username / Phone number:** `+251911234567`
  - **Password / Access instructions:**
    ```text
    OTP verification is disabled in this release build (EXPO_PUBLIC_REQUIRE_OTP=false).
    Enter +251911234567 and tap Continue to sign in immediately.
    If prompted for first-time profile setup, enter any display name (e.g. "Google Reviewer") and tap Complete setup.
    ```
  - **Checkbox:** `No other information is required to access my app.`

### Ads
- **Does your app contain ads?** `No, my app does not contain ads`

### Target Audience and Content
- **Target age groups:** `18 and over` *(do not select age groups under 18)*
- **Could your store listing appeal to children?** `No`

### Content Rating (IARC Questionnaire)
- **Category:** `Utility, Productivity, Communication, or Other` *(or Social/Communication)*
- **User interaction / user-generated content (chat, profiles, ratings):** `Yes` *(in-app trip chat, profile names/photos, trip notes, and ratings)*
- **Does the app natively allow users to share their current live physical location with other users?** `No` *(users pick meeting/drop-off points; continuous live GPS tracking is not broadcast)*
- **In-app digital purchases / subscriptions:** `No`
- **Violence, sexual content, profanity, gambling, alcohol/tobacco/drugs:** `No`

### Other Policy Declarations
- **News app:** `No`
- **COVID-19 contact tracing / status app:** `No`
- **Government app:** `No`
- **Financial features:** `No` *(RideMate only calculates ETB fare splits; riders pay externally in cash or mobile money)*
- **Health features:** `No`
- **Background location permission:** `No` *(only foreground `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION` are requested)*

---

## 3. Data Safety Questionnaire

### Overview Questions
- **Does your app collect or share any of the required user data types?** `Yes`
- **Is all user data collected by your app encrypted in transit?** `Yes` *(HTTPS/TLS)*
- **Do you provide a way for users to request that their data is deleted?** `Yes`
- **Delete account / data deletion URL:** `https://ridemate-hqvi.onrender.com/privacy` *(Section 5 documents deletion requests via `mezid58@gmail.com`)*

### Data Types to Declare

| Category & Data Type | Collected | Shared | Required / Optional | Purpose(s) |
| :--- | :---: | :---: | :--- | :--- |
| **Location → Approximate & Precise location** | Yes | Yes *(selected trip route endpoints shown to matched riders)* | Optional for device GPS; required for trip search/post routes | App functionality |
| **Personal info → Name** | Yes | Yes *(visible to other riders on trips)* | Required | App functionality |
| **Personal info → Phone number** | Yes | Yes *(visible only to accepted members of the same trip)* | Required | App functionality, Account management |
| **Personal info → Other info** *(optional gender)* | Yes | No *(used server-side for women-only ride eligibility)* | Optional | App functionality |
| **Photos and videos → Photos** *(optional profile avatar)* | Yes | Yes *(visible on profile & trip member lists)* | Optional | App functionality |
| **Messages → Other in-app messages** *(trip chat)* | Yes | Yes *(with accepted riders in the same trip)* | Optional *(only if sent)* | App functionality |
| **App activity → Other user-generated content / actions** *(saved places, alerts, ratings, safety reports)* | Yes | Partially *(ratings visible on profile; reports used only for moderation)* | Optional | App functionality, Fraud prevention, security, and compliance |
| **Device or other IDs** *(Expo Push Token)* | Yes | No *(sent only to Expo Push Service for notifications)* | Optional | App functionality |

### Additional Notes
- **App info and performance (Crash logs / Diagnostics):** Currently **not active** because `EXPO_PUBLIC_SENTRY_DSN` is unset in `mobile/eas.json` and empty in `mobile/.env`. If you configure a Sentry DSN later, also declare **Crash logs** and **Diagnostics**.
- **Not collected:** Financial info (cards/bank accounts), Health & fitness, Contacts, Calendar, Web browsing, Audio/Files, or Advertising IDs.
- **Pre-submission check:** Ensure `backend/` with `src/privacy.controller.ts` is deployed on Render (`https://ridemate-hqvi.onrender.com/privacy` returns HTTP 200) and `OTP_REQUIRED` remains `"false"` on Render for reviewer login.
