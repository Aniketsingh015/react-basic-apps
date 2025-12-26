import express from 'express';
import bodyParser from 'body-parser';
import apiRouter from './routes';

const app = express();
app.use(bodyParser.json());
app.use('/api', apiRouter);

// export an app for tests
export { app };
