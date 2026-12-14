# Hosting the tool and installing it as an app

From v94 the tool can be installed as an app (a progressive web app) in Chrome or Edge, with its own window and icon, opening without an internet connection. To be installable it must be served from a web address over HTTPS; opened from its HTML file on disk it works exactly as before, but cannot be installed.

These steps host the repository on **Cloudflare Pages**, deployed automatically from GitHub on each push, and restrict it with **Cloudflare Access** to the email addresses you name. Both are free at this scale (Access is free for up to 50 users).

Hosting the tool does not put any matter material online. Programme (`.xer`) files, saved views and work files are read and written on the computer using the tool and are never sent to the site. Only the tool's own files are served.

## 1. Create the Pages project

1. Sign in to the Cloudflare dashboard (create a free account if needed) and go to **Workers & Pages**.
2. Select **Create application**, then **Pages**, then **Connect to Git**. (If the dashboard offers a Worker first, look for the option to create a Pages project instead.)
3. Connect your GitHub account when asked, and give the *Cloudflare Workers and Pages* GitHub app access to **Tim79b/gantt-comparison-tool** only.
4. Select the repository, then **Begin setup**:
   - **Project name:** for example `lh-delay-analysis` (this sets the address, `lh-delay-analysis.pages.dev`)
   - **Production branch:** `main`
   - **Framework preset:** None
   - **Build command:** `exit 0`
   - **Build output directory:** `/` (the repository root)
5. Select **Save and Deploy**. After about a minute the site is live at `https://<project-name>.pages.dev`.

From then on, each push to `main` is deployed automatically to the live address. Pushes to other branches get their own preview addresses and do not change the live tool.

### Preview and live

New versions are released to the **`preview`** branch first. Cloudflare deploys each push there to a preview address and keeps the alias **`https://preview.<project-name>.pages.dev`** pointing at the latest one, so the newest version can be tried there without changing the live tool. On the preview address the tool shows **PREVIEW** in red beside its version number, and its icons carry a red **P** (installed from there, it is a separate app named *… (PREVIEW)*, alongside the live one). The preview address is protected by the second Access application (`*.<project-name>.pages.dev`) described below.

When a version is ready to go live, `preview` is merged into `main` (a fast-forward) and `main` is pushed. Cloudflare then deploys it to `https://<project-name>.pages.dev`, and installed copies of the app offer the new version as described under *How new versions arrive*. Until then the live tool and the installed app stay on the last version made live.

## 2. Restrict it with Cloudflare Access

Do this straight after the first deployment. By default Pages' own Access setting protects only the preview addresses, not the main `*.pages.dev` address, so it needs these extra steps:

1. In the Pages project, go to **Settings**, then **General**, and select **Enable access policy**.
2. Select **Manage** on the Access policy it creates. This opens Zero Trust; if asked, choose a team name and the **Free** plan.
3. Under **Access**, go to **Applications**, select the application for the project, and select **Configure**.
4. Under **Public hostname**, delete the `*` from the **Subdomain** field, so that the application covers `<project-name>.pages.dev` itself, and save. If saving fails, change the application name slightly and save again.
5. Return to the Pages project, **Settings**, **General**, and select **Enable access policy** again. This protects the preview addresses once more. There should now be two Access applications: one for `<project-name>.pages.dev` and one for `*.<project-name>.pages.dev`.
6. In each application's **Policies**, set the rule to **Include → Emails** with the addresses allowed (your own, and anyone at Lyall Hamson you authorise), and remove any wider rule.
7. Under **Settings → Authentication**, make sure **One-time PIN** is enabled. Visitors enter their email address and type in the code sent to it. A Microsoft (Entra ID) or Google sign-in can be added instead if preferred.
8. Set the application's **Session duration** to a long period, such as **1 month**. The installed app keeps working when the session expires; it just cannot check for new versions until you sign in again (it shows *Sign in to check for a new version*).

Check: open the address in a private window. You should see the Cloudflare sign-in page, not the tool.

If Chrome or Edge does not offer to install the tool after signing in, add a third Access application covering only the paths `manifest.webmanifest` and `icons/*` on the same hostname, with a **Bypass → Everyone** policy. These files hold only the app's name and icons.

## 3. Install it

1. Open `https://<project-name>.pages.dev` in Chrome or Edge and sign in.
2. Select **Install as app** under the version number in the tool's header, or the install icon at the right of the address bar (Edge: **… → Apps → Install this site as an app**).
3. The tool opens in its own window and is added to the Start menu (Windows) or Applications / Launchpad (Mac). Pin it to the taskbar or Dock if wanted.

Open it online once on each computer after installing. From then on it opens offline, including the Excel and PDF exports.

## How new versions arrive

When a new version is pushed to `main`, the next time the installed app is opened it starts from the version it holds and checks the site in the background. Where there is a newer version, it shows **Version N of the tool is available** with **Reload now** and **Later**. Nothing changes until you reload, so an analysis in progress is never changed beneath you. Where a work file is linked, it is saved before reloading.

Each version remains available in `versions/` at `https://<project-name>.pages.dev/versions/apab-xer-vN.html`, so that an analysis can be reproduced with the version that produced it. Archived versions are not installed or kept offline.

## Moving from the file-based tool

Settings, saved curve set-ups and the remembered work file kept *in the browser* belong to the address the tool is opened from. The installed app starts without those kept for the copy opened from your desktop. To carry an analysis across, open its **work file** (or a saved view) in the installed app; everything it holds comes across with it.

## Other hosts

The site is plain static files and works on any HTTPS host. The `_headers` file is specific to Cloudflare Pages. It makes sure the tool, its manifest and its service worker are always checked with the site, and it asks search engines not to index it; other hosts ignore it. GitHub Pages also works, but on GitHub's ordinary plans a Pages site is publicly reachable even when the repository is private.
