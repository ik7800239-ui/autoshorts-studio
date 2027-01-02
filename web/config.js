// AutoShorts Studio v4 — Public client config (Firebase Web SDK + public OAuth Web Client ID).
// Zero private secrets here (never put Client Secret, Gemini keys, or service account private keys in web/).
window.AUTOSHORTS_CONFIG = {
  firebase: {
    apiKey: "AIzaSyAvi8s3pYW1VkzJvdOwmsp1sjk9dGLSP5s",
    authDomain: "jarvis-8381b.firebaseapp.com",
    databaseURL: "https://jarvis-8381b-default-rtdb.firebaseio.com",
    projectId: "jarvis-8381b",
    storageBucket: "jarvis-8381b.firebasestorage.app",
    messagingSenderId: "749411115243",
    appId: "1:749411115243:web:b882a2bce051c569ea1eae",
    measurementId: "G-H3RNGVSZTT",
  },
  googleOAuthClientId: "749411115243-c2ftbidjs21mq926b8ocadqkgm3f468p.apps.googleusercontent.com",
  metaAppId: "",
  tiktokClientKey: "",
  apiBaseUrl: location.hostname.endsWith("github.io")
    ? "https://autoshorts-studio-ochre.vercel.app"
    : "",
  githubRepo: "ik7800239-ui/autoshorts-studio",
  // Strict family-safe, zero-popunder monetization config (no 18+, adult, dating, gambling, or popunders)
  ads: {
    familySafeOnly: true,
    allowPopunders: false,
    monetagSiteId: "3652221",
    messageSponsorUrl: "",
    messageSponsorLabel: "Sponsored · Family-Safe Partner Slot",
    sidebarGiftUrl: "",
    sidebarGiftLabel: "Bonus · Creator Perks",
  },
};
