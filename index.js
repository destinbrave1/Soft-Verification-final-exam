
const express  = require('express')
const app = express()


//import routes
const authRoute =require('./routes/auth');

//route middleware

app.use('/api/users', authRoute);

app.listen(3000,()=> console.log('Server up and running'));

