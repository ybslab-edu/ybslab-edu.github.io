// Firebase compat 10.14.1；升版時一併核對三支未修改原檔與離線 SRI 測試。
export const FIREBASE_INTEGRITY=Object.freeze({
 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js':'sha384-ZaR6mWzmJtrRibZ1Vm7SoHFr8OXjyAuGAXalGDKqbxFT18oi/z+oZLIRFkpeNor1',
 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js':'sha384-I1LYojsZ5RM1cOda44Z2h42Qa6YfsQ1XkXxREnhp4ueYBR/4d1pG1K+NZM537Vsj',
 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js':'sha384-Ke0FJhH7LyRqDxZ0wt+/OXV38yfQVu7g9VPEEGjYmB4RVOY/ta04uecRhsMwT7V3'
});
export function firebaseIntegrity(src){
 const integrity=Object.hasOwn(FIREBASE_INTEGRITY,src)?FIREBASE_INTEGRITY[src]:null;
 if(!integrity)throw Error('Missing Firebase SDK integrity: '+src);
 return integrity;
}
