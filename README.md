# HealthAssistantChatbot

This is a frontend prototype for a Health AI assistant. It includes a demo login flow (Google demo button and OTP demo) and UI enhancements.

## Enable real Firebase Auth
1. Create a Firebase project and enable **Google** and **Phone** sign-in methods in the Firebase console.
2. Create a `firebase-config.js` in the project root (next to `index.html`) with the contents from `firebase-config.example.js` and your project values.
3. In `index.html`, add the Firebase CDN scripts and your config before `app.js`:

```html
<!-- Firebase (compat) -->
<script src="https://www.gstatic.com/firebasejs/9.17.1/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/9.17.1/firebase-auth-compat.js"></script>
<script src="firebase-config.js"></script>
<script>
  if(window.FIREBASE_CONFIG){
    firebase.initializeApp(window.FIREBASE_CONFIG);
    console.log('Firebase initialized');
  }
</script>
<script src="app.js"></script>
```

4. Open the app and use real Google or phone OTP sign-in.

## Notes
- Phone sign-in requires reCAPTCHA. The script creates an invisible reCAPTCHA container automatically.
- This project is a frontend-only demo. For production, secure your Firebase rules and restrict API keys accordingly.
