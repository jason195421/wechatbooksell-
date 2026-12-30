App({
  globalData: {
    apiBaseUrl: 'https://wechatbooksell.pages.dev',
    // 通过 Cloudflare Pages Functions 创建真实微信支付订单。
    useMockPayment: false,
    // 使用 wx.login 凭证通过 Cloudflare Pages Functions 换取会话。
    useMockLogin: false,
    // 发布和图片上传通过 Cloudflare Pages API 处理。
    useMockPublish: false,
    sessionToken: '',
    userProfile: null
  },
  onLaunch() {
    const savedToken = wx.getStorageSync('campus_session_token') || '';
    if (savedToken === 'demo-session-token') {
      wx.removeStorageSync('campus_session_token');
      wx.removeStorageSync('campus_user_profile');
    }
    this.globalData.sessionToken = savedToken === 'demo-session-token' ? '' : savedToken;
    this.globalData.userProfile = this.globalData.sessionToken ? (wx.getStorageSync('campus_user_profile') || null) : null;
  }
})
