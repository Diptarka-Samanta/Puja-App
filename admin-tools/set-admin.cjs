// Run on a trusted machine ONLY. Never put service account JSON on a website.
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
(async()=>{
  const [project,email,mode='grant']=process.argv.slice(2);
  if(!project||!email||!['grant','revoke'].includes(mode))throw Error('Usage: node set-admin.cjs PROJECT_ID EMAIL grant|revoke');
  initializeApp({credential:applicationDefault(),projectId:project});
  const auth=getAuth(),user=await auth.getUserByEmail(email);
  if(mode==='grant'&&!user.emailVerified)throw Error('Verify the administrator email first.');
  const claims={...(user.customClaims||{})};
  if(mode==='grant')claims.admin=true;else delete claims.admin;
  await auth.setCustomUserClaims(user.uid,claims);
  if(mode==='revoke')await auth.revokeRefreshTokens(user.uid);
  console.log(mode==='grant'?'Administrator claim granted.':'Administrator claim removed.','Sign out and sign in again to refresh the ID token.');
})().catch(err=>{console.error(err.message);process.exitCode=1;});
