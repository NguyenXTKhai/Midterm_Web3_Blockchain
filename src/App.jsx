import React, { useState, useEffect } from "react";
import { ethers } from "ethers";

// ✅ ABI rút gọn — không cần file JSON
const tokenAbi = [
  // Hàm ERC20 cơ bản
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
  // Sự kiện
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
];

// ⚠️ Thay bằng địa chỉ contract bạn đã deploy (Hardhat hoặc Sepolia)
const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

export default function App() {
  const [account, setAccount] = useState("");
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [spender, setSpender] = useState("");
  const [amount, setAmount] = useState("");
  const [allowances, setAllowances] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [tokenInfo, setTokenInfo] = useState({ name: "", symbol: "", decimals: 18 });

  // ✅ Kết nối MetaMask
  async function connectWallet() {
    if (!window.ethereum) return alert("⚠️ Vui lòng cài MetaMask!");
    const prov = new ethers.BrowserProvider(window.ethereum);
    await prov.send("eth_requestAccounts", []);
    const signer = await prov.getSigner();
    const addr = await signer.getAddress();
    setAccount(addr);
    setProvider(prov);
    setSigner(signer);

    const tokenContract = new ethers.Contract(CONTRACT_ADDRESS, tokenAbi, signer);
    setContract(tokenContract);

    const name = await tokenContract.name();
    const symbol = await tokenContract.symbol();
    const decimals = await tokenContract.decimals();
    setTokenInfo({ name, symbol, decimals });

    fetchAllowances(tokenContract, addr);
    fetchUserTransactions(tokenContract, addr);
  }

  // ✅ Approve spender
  async function approveSpender() {
    if (!spender || !amount) return alert("Nhập đầy đủ thông tin!");
    const tx = await contract.approve(spender, ethers.parseUnits(amount, tokenInfo.decimals));
    await tx.wait();
    alert("✅ Đã approve spender!");
    fetchAllowances(contract, account);
    fetchUserTransactions(contract, account);
  }

  // ✅ Xóa spender (approve = 0)
  async function removeSpender(spenderAddr) {
    const tx = await contract.approve(spenderAddr, 0);
    await tx.wait();
    alert("❌ Đã xoá spender!");
    fetchAllowances(contract, account);
    fetchUserTransactions(contract, account);
  }

  // ✅ Lấy danh sách spender được approve
  async function fetchAllowances(contract, userAddr) {
    const filter = contract.filters.Approval(userAddr, null);
    const logs = await contract.queryFilter(filter, -5000);
    const data = await Promise.all(
      logs.map(async (l) => {
        const allowance = await contract.allowance(userAddr, l.args[1]);
        return {
          spender: l.args[1],
          allowance: ethers.formatUnits(allowance, tokenInfo.decimals),
        };
      })
    );
    setAllowances(data);
  }

  // ✅ Lấy lịch sử giao dịch (Transfer + transferFrom)
  async function fetchUserTransactions(contract, userAddr) {
    if (!contract || !userAddr) return;

    const filterTo = contract.filters.Transfer(null, userAddr);
    const filterFrom = contract.filters.Transfer(userAddr, null);
    const eventsTo = await contract.queryFilter(filterTo, -5000);
    const eventsFrom = await contract.queryFilter(filterFrom, -5000);

    const approvalFilter = contract.filters.Approval(userAddr, null);
    const approvals = await contract.queryFilter(approvalFilter, -5000);
    const approvedSpenders = approvals.map((a) => a.args[1].toLowerCase());

    const transferFromSpenders = [];
    for (const e of eventsFrom) {
      const tx = await e.getTransaction();
      if (
        approvedSpenders.includes(tx.from.toLowerCase()) &&
        e.args[0].toLowerCase() === userAddr.toLowerCase()
      ) {
        transferFromSpenders.push({ ...e, txFrom: tx.from });
      }
    }

    const allTxs = [...eventsTo, ...eventsFrom, ...transferFromSpenders]
      .sort((a, b) => Number(b.blockNumber) - Number(a.blockNumber))
      .slice(0, 15)
      .map((e) => ({
        type:
          e.args[0].toLowerCase() === userAddr.toLowerCase()
            ? e.txFrom
              ? `TransferFrom (by ${e.txFrom.slice(0, 8)}...)`
              : "Sent"
            : "Received",
        from: e.args[0],
        to: e.args[1],
        amount: ethers.formatUnits(e.args[2], tokenInfo.decimals),
        hash: e.transactionHash,
      }));

    setTransactions(allTxs);
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8 text-gray-900">
      <h1 className="text-3xl font-bold mb-6">
        💰 ERC20 Web3 App — Approve CRUD + Transaction History
      </h1>

      {!account ? (
        <button
          onClick={connectWallet}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg"
        >
          🔗 Kết nối MetaMask
        </button>
      ) : (
        <>
          <p className="mb-4">
            Đã kết nối: <b>{account}</b>
          </p>

          <div className="grid grid-cols-2 gap-8">
            {/* CRUD Approve Section */}
            <div className="bg-white shadow-md p-6 rounded-xl">
              <h2 className="text-xl font-semibold mb-4">
                ⚙️ Quản lý Spender (Approve CRUD)
              </h2>
              <input
                type="text"
                placeholder="Địa chỉ Spender"
                className="border p-2 w-full mb-2"
                onChange={(e) => setSpender(e.target.value)}
              />
              <input
                type="number"
                placeholder="Số lượng Token"
                className="border p-2 w-full mb-2"
                onChange={(e) => setAmount(e.target.value)}
              />
              <button
                onClick={approveSpender}
                className="bg-green-600 text-white px-4 py-2 rounded-lg"
              >
                ✅ Approve
              </button>

              <h3 className="text-lg mt-6 mb-2 font-semibold">
                Danh sách Spender:
              </h3>
              {allowances.length === 0 && <p>Chưa có spender nào.</p>}
              {allowances.map((a, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center bg-gray-50 p-2 rounded mt-1"
                >
                  <span>
                    {a.spender.slice(0, 10)}... — {a.allowance}{" "}
                    {tokenInfo.symbol}
                  </span>
                  <button
                    onClick={() => removeSpender(a.spender)}
                    className="text-red-600 font-semibold hover:underline"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>

            {/* Transaction History */}
            <div className="bg-white shadow-md p-6 rounded-xl">
              <h2 className="text-xl font-semibold mb-4">
                📜 Lịch sử Giao dịch
              </h2>
              {transactions.length === 0 && <p>Chưa có giao dịch nào.</p>}
              <ul>
                {transactions.map((tx, i) => (
                  <li key={i} className="border-b py-2">
                    <p>
                      <b>{tx.type}</b>: {tx.amount} {tokenInfo.symbol}
                    </p>
                    <p className="text-sm text-gray-600">
                      {tx.from.slice(0, 10)}... → {tx.to.slice(0, 10)}...
                    </p>
                    <a
                      href={`https://sepolia.etherscan.io/tx/${tx.hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 text-sm hover:underline"
                    >
                      Xem trên Etherscan
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
