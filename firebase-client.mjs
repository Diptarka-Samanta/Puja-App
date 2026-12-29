import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import * as auth from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import * as fs from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
export function connect(config) {
  const app = initializeApp(config);
  return { auth: auth.getAuth(app), pandal: fs.getFirestore(app), a: auth, f: fs };
}
