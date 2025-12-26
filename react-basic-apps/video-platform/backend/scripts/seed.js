"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const organization_model_1 = require("../src/models/organization.model");
const user_model_1 = require("../src/models/user.model");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
dotenv_1.default.config();
async function seed() {
    await mongoose_1.default.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/video_platform');
    console.log('Connected');
    const orgName = 'DemoOrg';
    let org = await organization_model_1.Organization.findOne({ name: orgName });
    if (!org)
        org = await organization_model_1.Organization.create({ name: orgName });
    const adminEmail = 'admin@demo.local';
    const existing = await user_model_1.User.findOne({ email: adminEmail });
    if (!existing) {
        const hashed = await bcryptjs_1.default.hash('password', 10);
        const admin = await user_model_1.User.create({ email: adminEmail, password: hashed, name: 'Admin', role: 'admin', organization: org._id });
        console.log('Created admin', admin.email);
    }
    else {
        console.log('Admin user exists');
    }
    mongoose_1.default.disconnect();
}
seed().catch((err) => { console.error(err); process.exit(1); });
