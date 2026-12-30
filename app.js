App({
  globalData: {
    apiBaseUrl: 'https://your-api.example.com',
    // 演示模式可直接在开发者工具走通订单状态。上线前改为 false。
    useMockPayment: true,
    // 接入自己的服务端后改为 false，使用 wx.login 换取真实会话。
    useMockLogin: true,
    // 演示模式下发布会直接返回成功。上线后改为 false。
    useMockPublish: true,
    sessionToken: '',
    userProfile: null
  },
  onLaunch() {
    this.globalData.sessionToken = wx.getStorageSync('campus_session_token') || '';
    this.globalData.userProfile = wx.getStorageSync('campus_user_profile') || null;
  }
})
