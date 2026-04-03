const path = require('path');
const express = require('express');
const bodyParser = require('body-parser');
// Importing the new mongoose function instead of mongoConnect.
const mongoose = require('mongoose');
const session = require('express-session');
// 1. Import the package and pass the session object to it
const MongoDBStore = require('connect-mongodb-session')(session); 
const csrf = require('csurf');
const flash = require('connect-flash');
// Import the error controller
const errorController = require('./controllers/error');
const User = require('./models/user');

const MONGODB_URI = 'mongodb+srv://hsesay9699:K8qjwenJoMsP4xMf@cluster0.2xai0cn.mongodb.net/shop';

// 2. Initialize the store pointing to your exact database
const store = new MongoDBStore({
  uri: MONGODB_URI,
  collection: 'sessions' // It will automatically create this collection
});
const csrfProtection = csrf();
const app = express();

const adminRoutes = require('./routes/admin');
const shopRoutes = require('./routes/shop');
const authRoutes = require('./routes/auth'); // Import new routes

app.set('view engine', 'ejs');
app.set('views', 'views'); // Tells Express where to look for templates

app.use(bodyParser.urlencoded({extended: false}));
app.use(express.static(path.join(__dirname, 'public')));
app.use(
  session({
    secret: 'my secret',
    resave: false,
    saveUninitialized: false,
    store: store // This tells it to save in MongoDB now!
  })
);
// Register CSRF Protection (Must be AFTER session is created)
app.use(csrfProtection);
app.use(flash());

// NEW MIDDLEWARE: Rehydrating the Mongoose User object
app.use((req, res, next) => {
  // 1. If there is no user in the session (not logged in), skip this entirely!
  if (!req.session.user) {
    return next();
  }
  
  // 2. If a session user exists, use their ID to fetch the real Mongoose model
  User.findById(req.session.user._id)
    .then(user => {
      // 3. Attach the fully powered Mongoose user object to the request
      req.user = user; 
      next();
    })
    .catch(err => console.log(err));
});

// This middleware uses res.locals to pass the CSRF token and the 
// authentication status to every single EJS view automatically.
// This eliminates the need to manually pass them in every controller.
app.use((req, res, next) => {
  res.locals.isAuthenticated = req.session.isLoggedIn;
  res.locals.csrfToken = req.csrfToken();
  next();
});

app.use('/admin', adminRoutes);
app.use(shopRoutes);
app.use(authRoutes);

// Use the error controller to handle 404 requests
app.use(errorController.get404);

// Updated the database connection to use Mongoose instead of the native MongoDB driver.
// Mongoose manages the connection pool for us and simplifies database interactions.
mongoose
  .connect(MONGODB_URI)
  .then(result => {
    app.listen(3000);
    console.log('Connected via Mongoose!');
  })
  .catch(err => {
    console.log(err);
  });