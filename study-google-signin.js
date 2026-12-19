(function () {
  "use strict";

  const config = window.FOREIGN_FIREBASE_CONFIG;
  const sdk = "https://www.gstatic.com/firebasejs/13.5.0/";
  const errors = {
    "auth/popup-blocked": "Hãy cho phép cửa sổ bật lên để đăng nhập Google.",
    "auth/popup-closed-by-user": "Bạn đã đóng cửa sổ đăng nhập.",
    "auth/unauthorized-domain": "Tên miền này chưa được phép đăng nhập trong Firebase.",
    "auth/configuration-not-found": "Dự án chưa bật Firebase Authentication.",
    "auth/operation-not-allowed": "Chưa bật phương thức Google trong Firebase Authentication.",
    "auth/network-request-failed": "Không kết nối được với Firebase. Hãy kiểm tra mạng.",
    "auth/web-storage-unsupported": "Trình duyệt không cho phép lưu phiên đăng nhập.",
  };

  async function loadSdk() {
    const [app, auth] = await Promise.all([import(sdk + "firebase-app.js"), import(sdk + "firebase-auth.js")]);
    return { ...auth, initializeApp: app.initializeApp };
  }

  async function roadmapStore(auth, user, database) {
    const api = await database();
    function check() {
      if (!user || auth.currentUser !== user) throw new Error("Phiên đăng nhập đã thay đổi.");
    }
    check();
    const db = api.getDatabase(auth.app, "https://sohocngoaingu-default-rtdb.asia-southeast1.firebasedatabase.app");
    const path = "studyRoadmaps/" + user.uid + "/ielts";
    const plan = api.ref(db, path + "/plan");
    return {
      async read() {
        check();
        const data = (await api.get(plan)).val();
        check();
        return data && JSON.parse(data);
      },
      async create(value) {
        check();
        // Server-side rules reject overwriting an existing plan, even from another device.
        await api.set(plan, JSON.stringify(value));
        check();
      },
      subscribe(update, onError) {
        check();
        return api.onValue(api.ref(db, path + "/progress"), snap => {
          if (auth.currentUser === user) update(snap.val() || {});
        }, onError);
      },
      async save(field, value) {
        check();
        if (!/^(done|note|week|essay[12])_[0-9]{1,3}$/.test(field)) throw Error("Mục không hợp lệ.");
        await api.set(api.ref(db, path + "/progress/" + field), value || null);
        check();
      }
    };
  }

  // Keep the database reference bound to the signed-in user, never a caller-supplied UID.
  async function keyStore(auth, user, database) {
    const api = await database();
    const check = () => {
      if (!user || auth.currentUser !== user) throw new Error("Phiên đăng nhập đã thay đổi.");
    };
    check();
    const db = api.getDatabase(auth.app, "https://sohocngoaingu-default-rtdb.asia-southeast1.firebasedatabase.app");
    const ref = api.ref(db, "studyKeys/" + user.uid);
    return {
      async read() {
        check();
        const value = (await api.get(ref)).val();
        check();
        return typeof value === "string" ? value : "";
      },
      async write(value) {
        check();
        await api.set(ref, value || null);
        check();
      },
    };
  }

  async function connect(onProfile, load = loadSdk, database = () => import(sdk + "firebase-database.js")) {
    if (!config?.projectId || !config.apiKey || !config.appId || !config.authDomain) {
      throw new Error("Chưa cấu hình Firebase cho trang học.");
    }
    if (!window.isSecureContext || !/^https?:$/.test(location.protocol)) {
      throw new Error("Mở trang qua HTTPS hoặc localhost để đăng nhập.");
    }
    const api = await load();
    const auth = api.getAuth(api.initializeApp(config, "foreign-study"));
    auth.languageCode = "vi";
    await api.setPersistence(auth, api.browserLocalPersistence);
    const provider = new api.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    return new Promise((resolve, reject) => {
      api.onAuthStateChanged(auth, user => {
        onProfile(user ? {
          id: user.uid,
          name: user.displayName || user.email || "Tài khoản Google",
          roadmap: () => roadmapStore(auth, user, database),
          keyStore: () => keyStore(auth, user, database),
        } : null);
        resolve({
          signIn: () => api.signInWithPopup(auth, provider),
          signOut: () => api.signOut(auth),
        });
      }, reject);
    });
  }

  window.StudyGoogleSignIn = {
    connect,
    message: error => errors[error?.code] || "Không kết nối được với Google. Hãy tải lại trang và thử lại.",
  };
})();
