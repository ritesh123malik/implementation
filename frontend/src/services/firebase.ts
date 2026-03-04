import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
    apiKey: "AIzaSyCxV_JiHEMykTyLyW2ba9VtOHcsPu61-JU",
    authDomain: "lost-b55d8.firebaseapp.com",
    databaseURL: "https://lost-b55d8-default-rtdb.firebaseio.com",
    projectId: "lost-b55d8",
    storageBucket: "lost-b55d8.firebasestorage.app",
    messagingSenderId: "805227872638",
    appId: "1:805227872638:web:eee07259ee3da97b51732f"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

declare global {
    interface Window {
        firebaseAuth?: typeof auth;
    }
}
window.firebaseAuth = auth;
