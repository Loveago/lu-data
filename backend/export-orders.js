const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function exportOrdersToCSV() {
  try {
    console.log('Fetching orders from database...');
    
    // Fetch all orders with their items
    const orders = await prisma.order.findMany({
      include: {
        items: true
      }
    });

    console.log(`Found ${orders.length} orders`);

    // Prepare CSV header
    const headers = ['Recipient Phone', 'Total GB', 'Order ID', 'Order Code', 'Product ID', 'Quantity', 'Volume MB', 'Order Date'];
    
    // Prepare data rows
    const rows = [headers.join(',')];

    for (const order of orders) {
      for (const item of order.items) {
        // Use recipientPhone from OrderItem, fallback to customerPhone from Order
        const recipientPhone = item.recipientPhone || order.customerPhone;
        
        // Calculate total GB from hubnetVolumeMb (convert MB to GB)
        const volumeMb = item.hubnetVolumeMb || 0;
        const totalGb = volumeMb / 1024; // Convert MB to GB

        const row = [
          recipientPhone || '',
          totalGb.toFixed(2),
          order.id,
          order.orderCode || 'N/A',
          item.productId,
          item.quantity,
          volumeMb,
          order.createdAt.toISOString().split('T')[0]
        ];
        
        rows.push(row.join(','));
      }
    }

    console.log(`Prepared ${rows.length - 1} data rows for export`);

    // Generate filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const filename = `orders-export-${timestamp}.csv`;
    const filepath = path.join(__dirname, filename);

    // Write CSV file
    fs.writeFileSync(filepath, rows.join('\n'), 'utf8');
    console.log(`✓ CSV file created: ${filename}`);
    console.log(`✓ Full path: ${filepath}`);
    console.log(`✓ Total rows: ${rows.length - 1}`);

    return filepath;
  } catch (error) {
    console.error('Error exporting orders:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the export
exportOrdersToCSV()
  .then(() => {
    console.log('\nExport completed successfully!');
    console.log('You can open the CSV file in Excel to view and edit the data.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\nExport failed:', error);
    process.exit(1);
  });
