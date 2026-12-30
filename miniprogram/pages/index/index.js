const { loginWithWechat, saveSession } = require('../../utils/auth');
const books = [
  { id: 1, title: '高等数学（下册）', course: '高等数学 · 同济第七版', price: 22, original: 48, condition: '九成新', seller: '林同学', school: '华南理工大学', note: '少量重点标记', color: 'green', cover: '高等数学', category: '教材' },
  { id: 2, title: '经济学原理', course: '曼昆 · 第八版', price: 35, original: 69, condition: '近全新', seller: '阿楠', school: '中山大学', note: '无笔记无折痕', color: 'orange', cover: '经济学原理', category: '经管' },
  { id: 3, title: 'Java 编程思想', course: '计算机程序设计基础', price: 28, original: 79, condition: '八成新', seller: 'Kiki', school: '暨南大学', note: '有少量荧光笔', color: 'yellow', cover: 'Java', category: '计算机' },
  { id: 4, title: '大学英语四级真题', course: '2025 备考资料', price: 12, original: 29, condition: '九成新', seller: '周周', school: '华南师范大学', note: '附听力二维码', color: 'blue', cover: 'CET-4', category: '复习资料' }
];
const categories = [{name:'教材',count:'1,286 本'},{name:'复习资料',count:'342 份'},{name:'计算机',count:'217 本'},{name:'经管',count:'188 本'}];

Page({
  data: { books, displayBooks: books, categories, publishCategories: ['教材', '复习资料', '计算机', '经管'], publishConditions: ['全新', '近全新', '九成新', '八成新'], keyword: '', activeCategory: '全部', selectedBook: null, modal: '', favorites: {}, loggedIn: false, userProfile: null, publishImages: [], publishSubmitting: false, publishForm: { title: '', course: '', category: '教材', condition: '九成新', price: '', pickup: '东区图书馆门口', note: '' } },
  onLoad() {
    const savedBooks = wx.getStorageSync('campus_published_books') || [];
    if (Array.isArray(savedBooks) && savedBooks.length) books.unshift(...savedBooks);
    this.updateBooks();
    this.syncLoginState();
    this.loadRemoteBooks();
  },
  onShow() { this.syncLoginState(); this.loadRemoteBooks(); },
  syncLoginState() { const app = getApp(); this.setData({ loggedIn: !!app.globalData.sessionToken, userProfile: app.globalData.userProfile || null }); },
  login() {
    if (this.data.loggedIn) {
      wx.showToast({ title: '你已登录', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '微信登录中' });
    loginWithWechat().then(session => {
      saveSession(session);
      wx.hideLoading();
      this.syncLoginState();
      this.loadRemoteBooks();
      wx.showToast({ title: '登录成功', icon: 'success' });
    }).catch(error => {
      wx.hideLoading();
      wx.showModal({
        title: '登录失败',
        content: error.message || '暂时无法连接登录服务，请稍后重试',
        showCancel: false
      });
    });
  },
  loadRemoteBooks() {
    const app = getApp();
    if (!app.globalData.apiBaseUrl || app.globalData.apiBaseUrl.includes('your-api.example.com')) return;
    wx.request({
      url: `${app.globalData.apiBaseUrl}/api/books`,
      method: 'GET',
      success: res => {
        if (res.statusCode < 200 || res.statusCode >= 300 || !res.data || !Array.isArray(res.data.books)) return;
        const remoteBooks = res.data.books.map(book => this.normalizeRemoteBook(book));
        remoteBooks.forEach(remote => {
          const index = books.findIndex(local => String(local.id) === String(remote.id));
          if (index >= 0) books[index] = { ...books[index], ...remote }; else books.unshift(remote);
        });
        this.setData({ books, displayBooks: this.visibleBooks() });
      }
    });
  },
  normalizeRemoteBook(book) {
    const colorMap = { 教材: 'green', 复习资料: 'blue', 计算机: 'yellow', 经管: 'orange' };
    return { ...book, color: colorMap[book.category] || 'green', cover: book.title && book.title.length > 12 ? `${book.title.slice(0, 12)}…` : (book.title || '校园教材'), original: Math.max(Number(book.price || 0) + 10, Math.round(Number(book.price || 0) * 1.8)), seller: book.seller || '校园同学', school: book.school || '本校认证用户', note: book.note || '暂无备注' };
  },
  updateBooks() { this.setData({ displayBooks: this.visibleBooks() }); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value, activeCategory: '全部' }, () => this.updateBooks()); },
  setCategory(e) { this.setData({ activeCategory: e.currentTarget.dataset.category, keyword: '' }, () => this.updateBooks()); },
  visibleBooks() { const { keyword, activeCategory } = this.data; const key = keyword.trim().toLowerCase(); return books.filter(book => (activeCategory === '全部' || book.category === activeCategory) && (!key || [book.title, book.course, book.category, book.seller].some(v => v.toLowerCase().includes(key)))); },
  openDetail(e) { const id = String(e.currentTarget.dataset.id); this.setData({ selectedBook: books.find(book => String(book.id) === id), modal: 'detail' }); },
  closeModal() { this.setData({ modal: '', selectedBook: null }); },
  toggleFavorite(e) { const id = String(e.currentTarget.dataset.id); const favorites = { ...this.data.favorites, [id]: !this.data.favorites[id] }; this.setData({ favorites }); },
  contactSeller() { wx.showToast({ title: '已发送咨询', icon: 'none' }); },
  openCheckout() { this.setData({ modal: 'checkout' }); },
  createPaymentOrder(book) {
    // 生产环境替换为 wx.request 调用服务端。服务端校验价格和库存后返回 payment 参数。
    if (getApp().globalData.useMockPayment) {
      return Promise.resolve({ orderId: `SJ${Date.now().toString().slice(-8)}`, payment: null });
    }
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${getApp().globalData.apiBaseUrl}/api/orders`, method: 'POST',
        header: { Authorization: `Bearer ${getApp().globalData.sessionToken}` },
        data: { bookId: book.id, amount: book.price, delivery: 'campus_pickup' },
        success: res => {
          if (res.statusCode >= 200 && res.statusCode < 300 && res.data && res.data.payment) resolve(res.data);
          else reject(new Error((res.data && res.data.message) || '支付参数缺失'));
        },
        fail: reject
      });
    });
  },
  payNow() {
    const book = this.data.selectedBook;
    wx.showLoading({ title: '创建订单中' });
    this.createPaymentOrder(book).then(order => {
      if (getApp().globalData.useMockPayment) return order;
      return new Promise((resolve, reject) => {
        wx.requestPayment({ ...order.payment, success: resolve, fail: reject });
      });
    }).then(order => { wx.hideLoading(); this.setData({ modal: 'success', orderNo: order.orderId || `SJ${Date.now().toString().slice(-8)}` }); }).catch(error => { wx.hideLoading(); wx.showModal({ title: '支付未完成', content: error.message || '请检查微信支付服务配置后重试', showCancel: false }); });
  },
  openPublish() {
    this.setData({
      modal: 'publish',
      publishImages: [],
      publishSubmitting: false,
      publishForm: { title: '', course: '', category: '教材', condition: '九成新', price: '', pickup: '东区图书馆门口', note: '' }
    });
  },
  publish() { this.openPublish(); },
  onPublishInput(e) { const field = e.currentTarget.dataset.field; this.setData({ [`publishForm.${field}`]: e.detail.value }); },
  onPublishPickerChange(e) { const field = e.currentTarget.dataset.field; const options = field === 'category' ? this.data.publishCategories : this.data.publishConditions; this.setData({ [`publishForm.${field}`]: options[Number(e.detail.value)] }); },
  choosePublishImages() {
    wx.chooseMedia({ count: 9 - this.data.publishImages.length, mediaType: ['image'], sourceType: ['album', 'camera'], success: result => this.setData({ publishImages: this.data.publishImages.concat(result.tempFiles.map(file => file.tempFilePath)) }) });
  },
  removePublishImage(e) { const index = Number(e.currentTarget.dataset.index); const images = this.data.publishImages.slice(); images.splice(index, 1); this.setData({ publishImages: images }); },
  makePublishedBook(payload, serverBook) {
    const app = getApp();
    const profile = app.globalData.userProfile || {};
    const colorMap = { 教材: 'green', 复习资料: 'blue', 计算机: 'yellow', 经管: 'orange' };
    return {
      id: (serverBook && serverBook.id) || `local-${Date.now()}`,
      title: payload.title,
      course: payload.course || '校园教材',
      price: payload.price,
      original: Math.max(payload.price + 10, Math.round(payload.price * 1.8)),
      condition: payload.condition,
      seller: profile.nickName || '我',
      school: profile.school || '本校认证用户',
      note: payload.note || '暂无备注',
      color: colorMap[payload.category] || 'green',
      cover: payload.title.length > 12 ? `${payload.title.slice(0, 12)}…` : payload.title,
      category: payload.category,
      pickup: payload.pickup || '校内面交',
      images: payload.images || [],
      isMine: true
    };
  },
  addPublishedBook(payload, serverBook) {
    const book = this.makePublishedBook(payload, serverBook);
    books.unshift(book);
    const savedBooks = wx.getStorageSync('campus_published_books') || [];
    const previousBooks = Array.isArray(savedBooks) ? savedBooks : [];
    wx.setStorageSync('campus_published_books', [book, ...previousBooks.filter(item => item.id !== book.id)].slice(0, 30));
    this.setData({ books, displayBooks: this.visibleBooks(), activeCategory: '全部', keyword: '' });
  },
  finishPublish(payload, serverBook) {
    this.addPublishedBook(payload, serverBook);
    this.setData({ publishSubmitting: false, modal: '' });
    wx.showToast({ title: '教材已发布', icon: 'success' });
  },
  uploadPublishImages(filePaths) {
    const app = getApp();
    if (!filePaths.length) return Promise.resolve([]);
    return Promise.all(filePaths.map(filePath => new Promise((resolve, reject) => {
      wx.uploadFile({
        url: `${app.globalData.apiBaseUrl}/api/uploads`,
        filePath,
        name: 'file',
        header: { Authorization: `Bearer ${app.globalData.sessionToken}` },
        success: res => {
          let result;
          try { result = JSON.parse(res.data || '{}'); } catch { result = {}; }
          if (res.statusCode >= 200 && res.statusCode < 300 && result.url) resolve(result.url);
          else reject(new Error(result.message || '图片上传失败'));
        },
        fail: reject
      });
    })));
  },
  submitPublish() {
    const form = this.data.publishForm;
    const title = (form.title || '').trim();
    const price = Number(form.price);
    if (!title) return wx.showToast({ title: '请填写书名', icon: 'none' });
    if (!Number.isFinite(price) || price <= 0 || price > 99999) return wx.showToast({ title: '请输入 0.01～99999 元', icon: 'none' });
    if (this.data.publishSubmitting) return;
    const app = getApp();
    if (!app.globalData.sessionToken) return wx.showModal({ title: '需要先登录', content: '发布教材前，请先在“我的”完成微信登录', showCancel: false });
    this.setData({ publishSubmitting: true });
    const payload = { ...form, title, price, images: this.data.publishImages };
    if (app.globalData.useMockPublish) {
      setTimeout(() => this.finishPublish(payload), 500);
      return;
    }
    this.uploadPublishImages(payload.images).then(images => new Promise((resolve, reject) => {
      const requestPayload = { ...payload, images };
      wx.request({
        url: `${app.globalData.apiBaseUrl}/api/books`,
        method: 'POST',
        header: { Authorization: `Bearer ${app.globalData.sessionToken}` },
        data: requestPayload,
        success: res => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve({ requestPayload, data: res.data || {} });
          else reject(new Error((res.data && res.data.message) || '发布失败，请重试'));
        },
        fail: reject
      });
    })).then(result => this.finishPublish(result.requestPayload, result.data.book)).catch(error => {
      this.setData({ publishSubmitting: false });
      wx.showToast({ title: error.message || '发布失败，请重试', icon: 'none' });
    });
  }
});
