import prisma from "./lib/prisma.js";

const Categories = ['Electronics', 'Clothing', 'Books', 'Toys', 'Sports', 'Cosmetics', 'Food', 'Pets', 'Kitchen', 'Other'];

function generateRandomName(): string {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    let result = '';

    for (let i = 0; i < 10; i++) {
        const randomIndex = Math.floor(Math.random() * characters.length);
        result += characters.charAt(randomIndex);
    }

    return result;
}

const arg = process.argv[2];
let custom_max_size = 200000;
if (arg) {
    const parsed = parseInt(arg, 10);
    if (!isNaN(parsed) && parsed > 0) {
        custom_max_size = parsed;
    }
}
const max_size = custom_max_size;
const batch_size = Math.min(10000, max_size);

async function main() {
    for (let i = 0; i < max_size; i += batch_size) {
        const batch = [];
        const current_batch_size = Math.min(batch_size, max_size - i);

        for (let j = 0; j < current_batch_size; j++) {
            batch.push({
                name: generateRandomName(),
                category: Categories[Math.floor(Math.random() * Categories.length)],
                price: parseFloat((Math.random() * 50000).toFixed(2)),
            });
        }
        await prisma.product.createMany({
            data: batch,
        });
    }
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });