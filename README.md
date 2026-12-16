# Into the Deep: personal reading plan app

A home-screen app where each grad registers, answers 10 questions, and gets their own Bible reading plan with YouVersion links and daily COMA questions. Their progress is saved to their account, and they can get a daily reminder notification.

Everything runs on free plans:

| Part | Service | What it does |
|---|---|---|
| The app | GitHub Pages | Hosts the app at `https://andrewdous.github.io/word/` |
| Accounts and progress | Firebase Auth + Firestore (free Spark plan) | A private account per person; Google sign-in is optional |
| Daily reminders | Firebase Cloud Messaging + GitHub Actions | A job runs every hour and sends reminders that are due |

Until you finish step 2, the app still works but saves plans on each device only, with no accounts or reminders.

---

## 1. Put the app on GitHub Pages (10 minutes)

1. Create a GitHub account if you don't have one, then create a **new public repository**, named `word`.
2. Upload every file and folder in this `reading-plan-app` folder to it, including the hidden `.github` folder.
   (On the repository page: **Add file → Upload files**, then drag the folder contents in. If `.github` won't drag, create the file `.github/workflows/daily-reminders.yml` with **Add file → Create new file** and paste its contents.)
3. Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After about a minute your app is live at `https://andrewdous.github.io/word/`.

## 2. Connect Firebase (15 minutes)

1. Go to **console.firebase.google.com** → **Create a project** (any name). Google Analytics isn't needed.
2. **Build → Authentication → Get started.** On *Sign-in method*, turn on **Anonymous**. Google is optional: to offer it, turn on **Google** there too, then set `GOOGLE_SIGN_IN` to `true` in `firebase-config.js`. Until then the app hides the Google button.
   Then in **Settings → Authorized domains**, click **Add domain** and add `andrewdous.github.io`.
3. **Build → Firestore Database → Create database.** Pick a location near you and start in **production mode**.
   Open the **Rules** tab, replace everything with the contents of `firestore.rules`, and click **Publish**.
4. **Project settings (gear icon) → General → Your apps → Web (`</>`)**. Register an app (any nickname, no hosting).
   Copy the values shown in `firebaseConfig` into `firebase-config.js` in your repository.
5. **Project settings → Cloud Messaging → Web Push certificates → Generate key pair.** Copy the key into `VAPID_KEY` in `firebase-config.js`.
6. Commit the change to `firebase-config.js`. The app now has accounts and saved progress.

The values in `firebase-config.js` are meant to be public. The Firestore rules make sure each person can only read and change their own plan.

## 3. Turn on daily reminders (5 minutes)

1. In Firebase: **Project settings → Service accounts → Generate new private key.** A `.json` file downloads.
   **Keep this file secret.** Don't upload it to the repository.
2. In GitHub: your repository → **Settings → Secrets and variables → Actions → New repository secret.**
   Name it `FIREBASE_SERVICE_ACCOUNT` and paste the **whole contents** of the `.json` file. Save, then delete the file from your computer.
3. Go to the **Actions** tab, enable workflows if asked, open **Daily reading reminders**, and click **Run workflow** with *dry run* ticked.
   The log lists who would get a reminder. Once that looks right, it runs by itself every hour.

If your app's address isn't `https://andrewdous.github.io/word/` (for example, a custom domain), add a repository **variable** (not a secret) named `APP_URL` with the full address.

---

## How it works for a grad

1. **Open the link.** On iPhone, the app first asks them to add it to the home screen, because iPhones only allow notifications from home-screen apps.
2. **Register:** their name and, if they want, a phone number. If Google sign-in is switched on, they can **Sign in with Google** instead, which lets them open the plan on any device and get it back on a new phone. Without Google, the plan lives on that phone only.
3. **Install:** Android shows a **Download the app** button. iPhone shows the Share → Add to Home Screen steps.
4. **Answer 10 questions** and get their plan.
5. **Each day:** a reminder at their chosen time (only if they haven't read yet that day). Tapping it opens today's reading. "I've read it" saves their progress and moves to the next reading. If they fall behind, the plan waits for them, and one tap restarts the dates from today.

## Good to know

- **Reminder timing:** GitHub runs the job hourly but can be 5–20 minutes late at busy times.
- **iPhone:** reminders need iOS 16.4 or later, and the app must be opened from the home-screen icon.
- **Google sign-in on iPhone home-screen apps:** if the Google window doesn't come back to the app, sign in with Google in Safari first, then open the home-screen app and sign in again.
- **GitHub pauses hourly jobs** in repositories with no activity for 60 days. The workflow adds an empty commit every 50 days to prevent this.
- **Free limits:** Firestore's free plan allows 50,000 reads and 20,000 writes a day, far more than a grad group needs. Push notifications through Firebase are free.
- **Privacy:** names and phone numbers are visible only to the person themself and to whoever owns the Firebase project. You can see or delete anyone's data in **Firestore → Data → users**.

## Files

| File | What it is |
|---|---|
| `index.html`, `app.js` | The app |
| `plan-core.js` | Builds each plan (shared by the app and the reminder job) |
| `firebase-config.js` | Your Firebase settings |
| `sw.js`, `manifest.webmanifest`, `icons/` | What makes it installable and lets it show notifications |
| `firestore.rules` | Privacy rules to paste into Firebase |
| `scripts/send-daily.js`, `.github/workflows/daily-reminders.yml` | The hourly reminder job |
