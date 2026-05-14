# LunaEase iOS Hosting Guide

## Option 1: Host as a mobile web app

This project is now a Progressive Web App. Upload the whole folder to any HTTPS static host, then open the URL in Safari on iPhone and use Share > Add to Home Screen.

Good hosts for this kind of app:
- Netlify
- Vercel
- GitHub Pages
- Cloudflare Pages

Important: service workers and install behavior require HTTPS in production. Opening `index.html` through `file://` is fine for previewing, but it will not behave like an installed iPhone app.

## Option 2: Submit to the iOS App Store

For the App Store, wrap this web app in a native iOS shell with Capacitor, then submit with Xcode and App Store Connect.

High-level steps:
1. Install Node.js and Xcode on a Mac.
2. Create a Capacitor project.
3. Copy these web files into the Capacitor web output folder.
4. Add the iOS platform with Capacitor.
5. Open the iOS project in Xcode.
6. Set app name, bundle identifier, icon, signing team, and privacy details.
7. Archive the app in Xcode.
8. Upload the build to App Store Connect.
9. Test with TestFlight.
10. Submit for App Review.

The PWA route is much faster for early testing. The App Store route is better when you need discovery, TestFlight, payments, push notifications, or a fully native release.
