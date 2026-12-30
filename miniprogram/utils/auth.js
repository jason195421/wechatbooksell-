function requestWechatSession({ code, userInfo }) {
  const app = getApp();
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${app.globalData.apiBaseUrl}/api/auth/wechat-login`,
      method: 'POST',
      data: { code, userInfo },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.data && res.data.token) {
          resolve(res.data);
        } else {
          const message = res.data && res.data.message;
          reject(new Error(message || `登录接口请求失败（${res.statusCode}）`));
        }
      },
      fail: reject
    });
  });
}

function loginWithWechat() {
  const app = getApp();
  return new Promise((resolve, reject) => {
    wx.login({
      success(loginResult) {
        if (!loginResult.code) return reject(new Error('未获取到微信登录凭证'));
        if (app.globalData.useMockLogin) {
          return resolve({ token: 'demo-session-token', user: { nickName: '校园同学', avatarUrl: '', school: '本校认证用户' } });
        }
        const submit = (userInfo) => requestWechatSession({ code: loginResult.code, userInfo }).then(resolve).catch(reject);
        if (typeof wx.getUserProfile !== 'function') return submit(null);
        wx.getUserProfile({
          desc: '用于展示校园书集头像和昵称',
          success(profileResult) { submit(profileResult.userInfo); },
          fail() { submit(null); }
        });
      },
      fail: reject
    });
  });
}

function saveSession(session) {
  const app = getApp();
  const user = session.user || session.userInfo || {};
  app.globalData.sessionToken = session.token;
  app.globalData.userProfile = user;
  wx.setStorageSync('campus_session_token', session.token);
  wx.setStorageSync('campus_user_profile', user);
  return user;
}

module.exports = { loginWithWechat, saveSession };
