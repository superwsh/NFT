// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";

contract NFTMarketplace is Ownable, ERC721URIStorage {
    constructor() Ownable() ERC721("NFTMarketplace", "NFTM") {}

    using Counters for Counters.Counter;
    Counters.Counter private _tokenIds;
    Counters.Counter private _itemsSold;
    uint public listPrice = 0.01 ether; //上架费用
    mapping(uint => ListedToken) public idToListedToken;

    struct ListedToken {
        uint tokenId;
        address payable owner;
        address payable seller;
        uint price;
        bool currentlyListed;
    }

    event TokenListedSuccess(
        uint256 indexed tokenId,
        address owner,
        address seller,
        uint256 price,
        bool currentlyListed
    );

    // owner
    function updateListPrice(uint _listPrice) external {
        require(msg.sender == owner(), "not owner");
        listPrice = _listPrice;
    }

    // all
    function createToken(
        string memory tokenURI,
        uint256 price
    ) external payable {
        require(msg.value == listPrice, "You should pay enough list price");

        _tokenIds.increment();
        uint tokenId = _tokenIds.current();
        _safeMint(msg.sender, tokenId);
        _setTokenURI(tokenId, tokenURI);
        ListedToken memory token = ListedToken(
            tokenId,
            payable(address(this)),
            payable(msg.sender),
            price,
            true
        );
        idToListedToken[tokenId] = token;
        _transfer(msg.sender, address(this), tokenId);
        emit TokenListedSuccess(
            tokenId,
            address(this),
            msg.sender,
            price,
            true
        );
    }

    function getAllNFTs() external view returns (ListedToken[] memory) {
        uint totalCount = _tokenIds.current();
        uint count = 0;
        for (uint i = 0; i < totalCount; i++) {
            if (idToListedToken[i + 1].currentlyListed) {
                count += 1;
            }
        }
        ListedToken[] memory tokens = new ListedToken[](count);
        uint index = 0;
        for (uint i = 0; i < totalCount; i++) {
            if (idToListedToken[i + 1].currentlyListed) {
                tokens[index] = idToListedToken[i + 1];
                index++;
            }
        }
        return tokens;
    }
    function getMyNFTs() external view returns (ListedToken[] memory) {
        //遍历所有nft，判断是否是属于自己并计数
        uint length = _tokenIds.current();
        uint count = 0;
        for (uint i = 0; i < length; i++) {
            ListedToken memory token = idToListedToken[i + 1];
            if (token.owner == msg.sender || token.seller == msg.sender) {
                count += 1;
            }
        }
        //构造返回数据
        ListedToken[] memory myTokens = new ListedToken[](count);
        uint index = 0;
        for (uint i = 0; i < length; i++) {
            ListedToken memory token = idToListedToken[i + 1];
            if (token.owner == msg.sender || token.seller == msg.sender) {
                myTokens[index] = token;
                index++;
            }
        }
        return myTokens;
    }

    // buyer
    function executeSale(uint tokenId) external payable {
        ListedToken storage token = idToListedToken[tokenId];

        require(token.currentlyListed, "Token must by listed");
        require(msg.value == token.price, "price not enough");

        token.owner = payable(msg.sender);
        token.seller = payable(msg.sender);
        token.currentlyListed = false;
        token.seller.call{value: msg.value};
        //支付手续费
        payable(owner()).call{value: listPrice};

        _transfer(address(this), msg.sender, tokenId);
        _itemsSold.increment();
    }

    // exten
    function getLatestIdToListedToken() external view returns (uint) {
        return _tokenIds.current();
    }

    function getListedTokenForId(
        uint tokenId
    ) external view returns (ListedToken memory) {
        return idToListedToken[tokenId];
    }

    function getCurrentToken() external view returns (ListedToken memory) {
        return idToListedToken[_tokenIds.current()];
    }

    function getListPrice() external view returns (uint) {
        return listPrice;
    }
}
