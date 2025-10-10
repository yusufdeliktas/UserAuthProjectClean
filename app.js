const express = require('express');
const path = require('path');
const logger = require('morgan');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const session = require('express-session'); // 🟢 session eklendi

const app = express();

// MongoDB bağlantısı
mongoose.connect('mongodb://127.0.0.1:27017/userAuthDB')
    .then(() => console.log('✅ MongoDB connected'))
    .catch(err => console.error('❌ MongoDB bağlantı hatası:', err));

// User şeması
const userSchema = new mongoose.Schema({
    firstName: String,
    lastName: String,
    username: String,
    password: String,
    email: String,
    countryCode: String,
    phone: String,
    address: String
});

const User = mongoose.model('User', userSchema);

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(logger('dev'));
app.use(cookieParser());

// 🟢 Session middleware
app.use(session({
  secret: 'supersecretkey',
  resave: false,
  saveUninitialized: true
}));

// Ana sayfa
app.get('/', (req, res) => {
    res.render('home');
});

// Register
app.get('/register', (req, res) => res.render('register', { error: null }));
app.post('/register', async (req, res) => {
 console.log(req.body);

    const { firstName, lastName, username, password, email, phone, address, countryCode } = req.body;

    // Validasyon
    if (!email.includes('@')) return res.render('register', { error: "❌ Geçerli bir e-posta giriniz" });
    if (!/^\d{6,15}$/.test(phone)) return res.render('register', { error: "❌ Telefon numarası hatalı" });
    if (!countryCode) return res.render('register', { error: "❌ Lütfen ülke seçin" });
   
    try {
        const user = new User({ firstName, lastName, username, password, email, phone, address, countryCode });
        await user.save();
        res.redirect('/login');
    } catch (err) {
        res.render('register', { error: "❌ Kayıt başarısız: " + err.message });
    }
});

// Login
app.get('/login', (req, res) => res.render('login', { error: null }));
app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ username, password });
    if (!user) return res.render('login', { error: "❌ Kullanıcı adı veya şifre hatalı" });

    // 🟢 Login sonrası session başlat
    req.session.user = user;

    // Dashboard'a yönlendir
    res.redirect('/dashboard/' + user._id);
});

// Dashboard
app.get('/dashboard/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.send("Kullanıcı bulunamadı");
        res.render('dashboard', { user });
    } catch (err) {
        res.send("Hata: " + err.message);
    }
});

// Profil sayfasını göster
app.get('/profile/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.send("Kullanıcı bulunamadı");
        res.render('profile', { user, error: null });
    } catch (err) {
        res.send("Hata: " + err.message);
    }
});

// Profil güncelle
app.post('/profile/:id', async (req, res) => {
    const { firstName, lastName, email, phone, address } = req.body;

    // Validasyon
    if (!email.includes('@')) return res.render('profile', { user: req.body, error: "❌ Geçerli e-posta giriniz" });
    if (!/^\d{6,15}$/.test(phone)) return res.render('profile', { user: req.body, error: "❌ Telefon 6-15 hane olmalı" });

    try {
        await User.findByIdAndUpdate(req.params.id, { firstName, lastName, email, phone, address });
        res.redirect('/dashboard/' + req.params.id);
    } catch (err) {
        res.render('profile', { user: req.body, error: "❌ Güncelleme başarısız: " + err.message });
    }
});

// Search
// Search GET route
app.get('/search', (req, res) => {
    const user = req.session?.user || null;
    res.render('search', { results: [], user }); // 🔹 Başta boş dizi gönderiyoruz
});

// Search POST route
app.post('/search', async (req, res) => {
    const { query } = req.body;
    const user = req.session?.user || null;

    console.log("Query:", query); // 🔹 POST verisinin geldiğini kontrol et

    try {
        const foundUsers = await User.find({
            $or: [
                { firstName: { $regex: query, $options: 'i' } },
                { lastName: { $regex: query, $options: 'i' } },
                { phone: { $regex: query, $options: 'i' } }
            ]
        });

        if (foundUsers.length > 0) {
            res.render('search', { results: foundUsers, user }); // 🔹 results ile gönderiyoruz
        } else {
            res.render('search', { results: [], user, message: "❌ Kullanıcı bulunamadı" });
        }

    } catch (err) {
        console.error("Search hatası:", err);
        res.render('search', { results: [], user, message: "❌ Hata: " + err.message });
    }
});



// Logout
app.get('/logout', (req, res) => {
    // 🟢 session temizleme
    req.session.destroy(err => {
        if (err) console.error("Logout hatası:", err);
        res.redirect('/');
    });
});

// Server
const PORT = 3000;
app.listen(PORT, () => console.log(`🚀 Server: http://localhost:${PORT}`));
