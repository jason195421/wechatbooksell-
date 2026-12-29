const books = [
  { id: 1, title: '高等数学（下册）', course: '高等数学 · 同济第七版', price: 22, original: 48, condition: '九成新', seller: '林同学', school: '华南理工大学', note: '少量重点标记', color: 'green', cover: '高等数学', category: '教材' },
  { id: 2, title: '经济学原理', course: '曼昆 · 第八版', price: 35, original: 69, condition: '近全新', seller: '阿楠', school: '中山大学', note: '无笔记无折痕', color: 'orange', cover: '经济学原理', category: '经管' },
  { id: 3, title: 'Java 编程思想', course: '计算机程序设计基础', price: 28, original: 79, condition: '八成新', seller: 'Kiki', school: '暨南大学', note: '有少量荧光笔', color: 'yellow', cover: 'Java', category: '计算机' },
  { id: 4, title: '大学英语四级真题', course: '2025 备考资料', price: 12, original: 29, condition: '九成新', seller: '周周', school: '华南师范大学', note: '附听力二维码', color: 'blue', cover: 'CET-4', category: '复习资料' }
];
const categories = [{name:'教材',count:'1,286 本'},{name:'复习资料',count:'342 份'},{name:'计算机',count:'217 本'},{name:'经管',count:'188 本'}];

Page({
  data: { books, displayBooks: books, categories, keyword: '', activeCategory: '全部', selectedBook: null, modal: '', favorites: {} },
  onLoad() { this.updateBooks(); },
  updateBooks() { this.setData({ displayBooks: this.visibleBooks() }); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value, activeCategory: '全部' }, () => this.updateBooks()); },
  setCategory(e) { this.setData({ activeCategory: e.currentTarget.dataset.category, keyword: '' }, () => this.updateBooks()); },
  visibleBooks() { const { keyword, activeCategory } = this.data; const key = keyword.trim().toLowerCase(); return books.filter(book => (activeCategory === '全部' || book.category === activeCategory) && (!key || [book.title, book.course, book.category, book.seller].some(v => v.toLowerCase().includes(key)))); },
  openDetail(e) { const id = Number(e.currentTarget.dataset.id); this.setData({ selectedBook: books.find(book => book.id === id), modal: 'detail' }); },
  closeModal() { this.setData({ modal: '', selectedBook: null }); },
  toggleFavorite(e) { const id = Number(e.currentTarget.dataset.id); const favorites = { ...this.data.favorites, [id]: !this.data.favorites[id] }; this.setData({ favorites }); },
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
        data: { bookId: book.id, amount: book.price, delivery: 'campus_pickup' },
        success: res => res.data && res.data.payment ? resolve(res.data) : reject(new Error('支付参数缺失')),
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
    }).then(order => { wx.hideLoading(); this.setData({ modal: 'success', orderNo: order.orderId || `SJ${Date.now().toString().slice(-8)}` }); }).catch(() => { wx.hideLoading(); wx.showModal({ title: '支付未完成', content: '订单将为你保留 15 分钟，请稍后重试', showCancel: false }); });
  },
  publish() { wx.showToast({ title: '发布功能即将开放', icon: 'none' }); }
});
