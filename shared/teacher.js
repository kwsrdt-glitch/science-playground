// 선생님 확인: 홈페이지(dscience)의 구글 로그인을 그대로 쓴다. 허용 계정은 홈페이지의 js/firebase.js 에 있다.
// 홈페이지 주소(dscience.vercel.app/science-playground) 밖에서는 파일이 없어 선생님 로그인이 되지 않는다.
const site = Promise.all([import('/js/auth.js'), import('/js/firebase.js')]);
site.catch(() => {});

export async function isTeacher() {
  try {
    const [, { auth, TEACHER_EMAIL }] = await site;
    await auth.authStateReady();
    const u = auth.currentUser;
    return !!u && u.email === TEACHER_EMAIL && u.emailVerified;
  } catch { return false; }
}
export async function signIn() {
  const s = await site.catch(e => { throw new Error(`홈페이지 로그인을 불러오지 못함 · 지금 주소 ${location.host} · ${e.message}`); });
  if (!await isTeacher()) await s[0].signInTeacher();
}
export async function idToken() {
  try { const [, { auth }] = await site; return await auth.currentUser?.getIdToken(); } catch { return undefined; }
}
export async function signOut() { try { await (await site)[0].signOutTeacher(); } catch {} }

// ── 학생: 홈페이지 계정 ──
// 홈페이지에 로그인한 학생. 없으면 null
export async function student() {
  try {
    const [, { auth }] = await site;
    await auth.authStateReady();
    const u = auth.currentUser;
    return u && /@dscience\.app$/.test(u.email || '') ? u : null;
  } catch { return null; }
}
// 결과: '' 또는 안내 문구
export async function signInStudent(nick, pw) {
  const s = await import('/js/session.js').catch(e => { throw new Error(`홈페이지 로그인을 불러오지 못함 · ${e.message}`); });
  return s.signInStudent(nick, pw);
}
