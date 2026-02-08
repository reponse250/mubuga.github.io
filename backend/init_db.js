const db = require('./db'); // Removed '/backend' because you are already in that folder
const bcrypt = require('bcrypt');

async function createAdmin() {
    try {
        console.log("⏳ Creating admin account...");
        
        const username = 'ELYSE';
        const password = 'rrppss'; 
        const role = 'super_admin';
        const name = 'Main Administrator';

        // Hash the password
        const hashedPw = await bcrypt.hash(password, 10);

        // Insert into database
        await db.query(
            'INSERT INTO users (name, username, password, role) VALUES (?, ?, ?, ?)',
            [name, username, hashedPw, role]
        );

        console.log("-----------------------------------------");
        console.log("✅ Admin account created successfully!");
        console.log(`Username: ${username}`);
        console.log(`Password: ${password}`);
        console.log("-----------------------------------------");
        process.exit();
    } catch (err) {
        console.error("❌ Error:", err.message);
        process.exit(1);
    }
}

createAdmin();