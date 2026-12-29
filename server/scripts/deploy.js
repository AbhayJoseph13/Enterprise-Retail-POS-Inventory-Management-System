const hre = require('hardhat');

async function main() {
  console.log('🚀 Deploying SupplyChainLedger smart contract to EVM network...');

  const SupplyChainLedger = await hre.ethers.getContractFactory('SupplyChainLedger');
  const ledger = await SupplyChainLedger.deploy();

  await ledger.waitForDeployment();

  const contractAddress = await ledger.getAddress();
  console.log(`✅ SupplyChainLedger deployed successfully at: ${contractAddress}`);
  console.log('Update your server .env with:');
  console.log(`BLOCKCHAIN_CONTRACT_ADDRESS=${contractAddress}`);
}

main().catch((error) => {
  console.error('❌ Deployment error:', error);
  process.exitCode = 1;
});

