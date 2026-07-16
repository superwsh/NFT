// 复现重复 bug：account0 创建 2 个 NFT，account1 创建 1 个 NFT，然后检查结果
const hre = require("hardhat");
const { expect } = require("chai");

async function main() {
  console.log("=".repeat(60));
  console.log("测试: getAllNFTs / getMyNFTs 重复数据 bug 复现");
  console.log("=".repeat(60));

  const [account0, account1] = await hre.ethers.getSigners();
  console.log("\naccount0:", account0.address);
  console.log("account1:", account1.address);

  // 部署合约
  const NFTMarketplace = await hre.ethers.getContractFactory("NFTMarketplace");
  const marketplace = await NFTMarketplace.deploy();
  await marketplace.deployed();
  console.log("\n合约已部署:", marketplace.address);

  // account0 创建 2 个 NFT
  console.log("\n--- account0 创建第 1 个 NFT ---");
  let tx = await marketplace.connect(account0).createToken(
    "ipfs://token-uri-1",
    hre.ethers.utils.parseEther("1.0"),
    { value: hre.ethers.utils.parseEther("0.01") }
  );
  await tx.wait();
  console.log("✅ tokenId=1 已创建 (account0)");

  console.log("\n--- account0 创建第 2 个 NFT ---");
  tx = await marketplace.connect(account0).createToken(
    "ipfs://token-uri-2",
    hre.ethers.utils.parseEther("2.0"),
    { value: hre.ethers.utils.parseEther("0.01") }
  );
  await tx.wait();
  console.log("✅ tokenId=2 已创建 (account0)");

  // account1 创建 1 个 NFT
  console.log("\n--- account1 创建第 3 个 NFT ---");
  tx = await marketplace.connect(account1).createToken(
    "ipfs://token-uri-3",
    hre.ethers.utils.parseEther("3.0"),
    { value: hre.ethers.utils.parseEther("0.01") }
  );
  await tx.wait();
  console.log("✅ tokenId=3 已创建 (account1)");

  // ==========================================
  // 检查 getAllNFTs
  // ==========================================
  console.log("\n" + "=".repeat(60));
  console.log("getAllNFTs() 返回结果:");
  console.log("=".repeat(60));
  const allNFTs = await marketplace.getAllNFTs();
  console.log(`总数量: ${allNFTs.length}`);
  for (let i = 0; i < allNFTs.length; i++) {
    const nft = allNFTs[i];
    console.log(`  [${i}] tokenId=${nft.tokenId}, owner=${nft.owner}, seller=${nft.seller}, currentlyListed=${nft.currentlyListed}, price=${hre.ethers.utils.formatEther(nft.price)} ETH`);
  }

  // 检查重复：用 Set 收集 tokenId，看是否有重复
  const tokenIds = allNFTs.map(n => n.tokenId.toString());
  const uniqueIds = new Set(tokenIds);
  if (tokenIds.length !== uniqueIds.size) {
    console.log(`\n❌ BUG! getAllNFTs 返回了重复的 tokenId! 总共 ${tokenIds.length} 条，唯一 ${uniqueIds.size} 条`);
  } else {
    console.log(`\n✅ getAllNFTs 无重复 (${tokenIds.length} 条数据, ${uniqueIds.size} 个唯一 tokenId)`);
  }

  // ==========================================
  // 检查 account1 的 getMyNFTs
  // ==========================================
  console.log("\n" + "=".repeat(60));
  console.log("account1 调用 getMyNFTs() 返回结果:");
  console.log("=".repeat(60));
  try {
    const myNFTs = await marketplace.connect(account1).getMyNFTs();
    console.log(`总数量: ${myNFTs.length}`);
    for (let i = 0; i < myNFTs.length; i++) {
      const nft = myNFTs[i];
      console.log(`  [${i}] tokenId=${nft.tokenId}, owner=${nft.owner}, seller=${nft.seller}, price=${hre.ethers.utils.formatEther(nft.price)} ETH`);
    }
    console.log(`\n✅ account1 的 getMyNFTs() 调用成功，无 panic`);
  } catch (err) {
    console.log(`\n❌ account1 的 getMyNFTs() 调用失败!`);
    console.log(`   错误: ${err.message}`);
  }

  // ==========================================
  // 检查 account0 的 getMyNFTs
  // ==========================================
  console.log("\n" + "=".repeat(60));
  console.log("account0 调用 getMyNFTs() 返回结果:");
  console.log("=".repeat(60));
  try {
    const myNFTs0 = await marketplace.connect(account0).getMyNFTs();
    console.log(`总数量: ${myNFTs0.length}`);
    for (let i = 0; i < myNFTs0.length; i++) {
      const nft = myNFTs0[i];
      console.log(`  [${i}] tokenId=${nft.tokenId}, owner=${nft.owner}, seller=${nft.seller}, price=${hre.ethers.utils.formatEther(nft.price)} ETH`);
    }

    // 检查 getMyNFTs 按 owner||seller 逻辑
    // account0 是 token1 和 token2 的 seller，但 owner 是 address(this) (合约)
    // 所以 account0 的 getMyNFTs 应该返回 token1 和 token2 (通过 seller 匹配)
    // 不应该返回 token3 (token3 的 seller 是 account1)
    const myTokenIds0 = myNFTs0.map(n => n.tokenId.toNumber());
    if (myTokenIds0.includes(3)) {
      console.log(`\n⚠️ 注意: account0 的 myNFTs 包含了 token3 (属于 account1)，这可能是预期行为（取决于业务逻辑）`);
    }
    console.log(`\n✅ account0 的 getMyNFTs() 调用成功`);
  } catch (err) {
    console.log(`\n❌ account0 的 getMyNFTs() 调用失败!`);
    console.log(`   错误: ${err.message}`);
  }

  // ==========================================
  // 总结
  // ==========================================
  console.log("\n" + "=".repeat(60));
  console.log("总结");
  console.log("=".repeat(60));
  console.log(`getAllNFTs 返回条数: ${allNFTs.length}，期望: 3`);
  if (allNFTs.length > 3) {
    console.log(`❌ 存在 ${allNFTs.length - 3} 条多余数据!`);
  }
  console.log("\n测试完成!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
