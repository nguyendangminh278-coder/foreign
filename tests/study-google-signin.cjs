const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const test = require("node:test");

function setup(protocol = "https:", configured = true) {
  const window = { isSecureContext: true };
  const context = vm.createContext({ window, location: { protocol } });
  for (const path of ["study-ai-config.js", "study-google-signin.js"]) {
    if (!configured && path === "study-ai-config.js") continue;
    vm.runInContext(fs.readFileSync(path, "utf8"), context);
  }
  return window;
}

test("Firebase restores identity, switches profiles and signs out via the auth observer", async () => {
  const { StudyGoogleSignIn, FOREIGN_FIREBASE_CONFIG } = setup();
  const auth = {};
  const events = [];
  let observe;
  const api = {
    initializeApp(config, name) {
      assert.equal(config, FOREIGN_FIREBASE_CONFIG);
      assert.equal(config.projectId, "sohocngoaingu");
      assert.equal(name, "foreign-study");
      return auth;
    },
    getAuth: app => app,
    browserLocalPersistence: "local",
    setPersistence: async (app, persistence) => {
      assert.equal(app, auth);
      assert.equal(persistence, "local");
      events.push("persistent");
    },
    GoogleAuthProvider: class {
      setCustomParameters(params) { assert.equal(params.prompt, "select_account"); }
    },
    onAuthStateChanged(app, callback) {
      observe = callback;
      callback({ uid: "a", displayName: "An" });
    },
    signInWithPopup(app, provider) {
      assert.equal(app, auth);
      assert.ok(provider instanceof api.GoogleAuthProvider);
      observe({ uid: "b", email: "b@example.org" });
    },
    signOut() { observe(null); },
  };
  const session = await StudyGoogleSignIn.connect(user => events.push(user && [user.id, user.name]), async () => api);
  await session.signOut();
  await session.signIn();
  observe(null);
  assert.deepEqual(events, ["persistent", ["a", "An"], null, ["b", "b@example.org"], null]);
});

test("No pretend login when Firebase is unavailable", async () => {
  const app = setup();
  const login = app.StudyGoogleSignIn;
  const failed = async () => { throw new Error("offline"); };
  await assert.rejects(login.connect(assert.fail, failed), /offline/);
  await assert.rejects(setup("https:", false).StudyGoogleSignIn.connect(assert.fail, failed), /cấu hình/);
  await assert.rejects(setup("file:").StudyGoogleSignIn.connect(assert.fail, failed), /HTTPS/);
  assert.match(login.message({ code: "auth/unauthorized-domain" }), /Tên miền/);
  assert.match(login.message({ code: "auth/popup-blocked" }), /cửa sổ/);
});
