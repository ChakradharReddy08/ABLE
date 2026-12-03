// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title FarmConnectEscrow & Provenance Prototype
 * @dev Combines farm produce batch provenance, IoT cold-chain transit tracking,
 *      and automated escrow release between Farmers, Buyers, and Railway Carriers.
 *      Designed for FarmConnect (ABLE) - Indian Railways Kisan Rail Integration.
 */
contract FarmConnectEscrow {

    // --- ENUMS & STRUCTS ---

    enum BatchStatus { Created, InTransit, Delivered, Cancelled, Disputed }
    enum EscrowStatus { AwaitingDeposit, Funded, Released, Refunded, Disputed }

    struct ColdChainLog {
        string stationCode;      // e.g., "HWH" (Howrah), "MGS" (Pt DD Upadhyaya), "NDLS" (New Delhi)
        int256 temperatureCelsius; // Multiplied by 10 for 1 decimal precision (e.g. 65 = 6.5 C)
        uint256 timestamp;
        bool isBreached;         // True if temperature exceeded safe threshold
        string sensorDeviceId;   // Identity of railway refrigerated parcel van sensor
    }

    struct ProduceBatch {
        string batchId;          // Unique batch / sell-request ID
        string cropName;         // e.g., "Tomato", "Potato", "Onion"
        uint256 quantityKg;      // Quantity in Kilograms
        string cropGrade;        // e.g., "Grade-A", "Export Quality"
        address payable farmer;  // Farmer wallet address
        string originStation;    // Starting railway station
        string destinationStation; // Destination railway station
        string ipfsMetadataHash; // IPFS CID of photos, lab certificate, waybill receipt
        uint256 harvestTimestamp;
        int256 maxSafeTempCelsius; // Max threshold (e.g. 120 = 12.0 C)
        BatchStatus status;
        ColdChainLog[] logs;
    }

    struct EscrowOrder {
        string orderId;          // Linked Order / Consignment ID
        string batchId;          // Reference to ProduceBatch
        address buyer;           // Buyer wallet address
        address payable farmer;  // Farmer recipient address
        uint256 amount;          // Locked escrow amount in Wei
        EscrowStatus status;
        uint256 createdAt;
        uint256 releasedAt;
        bool coldChainCompliant; // Track whether transit stayed within temp bounds
    }

    // --- STATE VARIABLES ---

    address public platformAdmin;
    address public railwayOracle; // Authorized oracle address for Indian Railways IoT updates

    // Mappings
    mapping(string => ProduceBatch) private batches;
    mapping(string => EscrowOrder) private escrowOrders;
    string[] private allBatchIds;
    string[] private allOrderIds;

    // --- EVENTS ---

    event BatchRegistered(
        string indexed batchId,
        string cropName,
        uint256 quantityKg,
        address indexed farmer,
        string originStation,
        string ipfsMetadataHash
    );

    event EscrowDeposited(
        string indexed orderId,
        string indexed batchId,
        address indexed buyer,
        address farmer,
        uint256 amount
    );

    event ColdChainCheckpointLogged(
        string indexed batchId,
        string stationCode,
        int256 temperatureCelsius,
        bool isBreached,
        uint256 timestamp
    );

    event DeliveryConfirmed(
        string indexed orderId,
        string indexed batchId,
        uint256 timestamp
    );

    event EscrowReleased(
        string indexed orderId,
        address indexed farmer,
        uint256 amount
    );

    event DisputeRaised(
        string indexed orderId,
        address indexed initiator,
        string reason
    );

    event DisputeResolved(
        string indexed orderId,
        address recipient,
        uint256 amount,
        string resolutionNotes
    );

    // --- MODIFIERS ---

    modifier onlyAdmin() {
        require(msg.sender == platformAdmin, "Only FarmConnect platform admin can call this");
        _;
    }

    modifier onlyCarrierOrAdmin() {
        require(
            msg.sender == railwayOracle || msg.sender == platformAdmin,
            "Only authorized Railway Oracle or Admin can log transit"
        );
        _;
    }

    // --- CONSTRUCTOR ---

    constructor(address _railwayOracle) {
        platformAdmin = msg.sender;
        railwayOracle = _railwayOracle != address(0) ? _railwayOracle : msg.sender;
    }

    // --- BATCH PROVENANCE FUNCTIONS ---

    /**
     * @notice Farmer registers a newly harvested agricultural lot on-chain.
     * @param _batchId Unique batch identifier (e.g., UUID or request_code)
     * @param _cropName Name of the produce
     * @param _quantityKg Total weight in kilograms
     * @param _cropGrade Quality grade
     * @param _originStation Origin railway station name or code
     * @param _destinationStation Target destination railway station
     * @param _ipfsHash IPFS CID containing high-res photos and waybill
     * @param _maxSafeTempCelsius Max allowable temperature multiplied by 10 (e.g. 120 = 12.0 C)
     */
    function registerBatch(
        string memory _batchId,
        string memory _cropName,
        uint256 _quantityKg,
        string memory _cropGrade,
        string memory _originStation,
        string memory _destinationStation,
        string memory _ipfsHash,
        int256 _maxSafeTempCelsius
    ) external {
        require(bytes(_batchId).length > 0, "Batch ID cannot be empty");
        require(batches[_batchId].farmer == address(0), "Batch ID already registered");
        require(_quantityKg > 0, "Quantity must be greater than zero");

        ProduceBatch storage newBatch = batches[_batchId];
        newBatch.batchId = _batchId;
        newBatch.cropName = _cropName;
        newBatch.quantityKg = _quantityKg;
        newBatch.cropGrade = _cropGrade;
        newBatch.farmer = payable(msg.sender);
        newBatch.originStation = _originStation;
        newBatch.destinationStation = _destinationStation;
        newBatch.ipfsMetadataHash = _ipfsHash;
        newBatch.harvestTimestamp = block.timestamp;
        newBatch.maxSafeTempCelsius = _maxSafeTempCelsius;
        newBatch.status = BatchStatus.Created;

        allBatchIds.push(_batchId);

        emit BatchRegistered(
            _batchId,
            _cropName,
            _quantityKg,
            msg.sender,
            _originStation,
            _ipfsHash
        );
    }

    // --- COLD-CHAIN & TRANSIT TRACKING ---

    /**
     * @notice Railway IoT Gateway or authorized carrier logs sensor checkpoints during transit.
     * @param _batchId ID of the consignment batch
     * @param _stationCode Station code where train checkpoint occurred
     * @param _tempCelsius Temperature multiplied by 10 (e.g., 65 = 6.5 C)
     * @param _sensorDeviceId Unique identifier of the sensor device
     */
    function logColdChainCheckpoint(
        string memory _batchId,
        string memory _stationCode,
        int256 _tempCelsius,
        string memory _sensorDeviceId
    ) external onlyCarrierOrAdmin {
        ProduceBatch storage batch = batches[_batchId];
        require(batch.farmer != address(0), "Batch does not exist");
        require(batch.status != BatchStatus.Delivered, "Consignment already delivered");

        bool breached = _tempCelsius > batch.maxSafeTempCelsius;

        batch.logs.push(ColdChainLog({
            stationCode: _stationCode,
            temperatureCelsius: _tempCelsius,
            timestamp: block.timestamp,
            isBreached: breached,
            sensorDeviceId: _sensorDeviceId
        }));

        batch.status = BatchStatus.InTransit;

        emit ColdChainCheckpointLogged(
            _batchId,
            _stationCode,
            _tempCelsius,
            breached,
            block.timestamp
        );
    }

    // --- ESCROW WORKFLOW ---

    /**
     * @notice Buyer deposits funds into smart contract escrow for an order.
     * @param _orderId Unique order ID matching the marketplace payment record
     * @param _batchId Reference to the registered produce batch
     * @param _farmer The farmer's payout address
     */
    function depositEscrow(
        string memory _orderId,
        string memory _batchId,
        address payable _farmer
    ) external payable {
        require(msg.value > 0, "Escrow deposit amount must be greater than zero");
        require(bytes(_orderId).length > 0, "Order ID cannot be empty");
        require(escrowOrders[_orderId].buyer == address(0), "Order ID already has an escrow");
        require(batches[_batchId].farmer != address(0), "Associated batch does not exist");
        require(_farmer != address(0), "Invalid farmer payout address");

        escrowOrders[_orderId] = EscrowOrder({
            orderId: _orderId,
            batchId: _batchId,
            buyer: msg.sender,
            farmer: _farmer,
            amount: msg.value,
            status: EscrowStatus.Funded,
            createdAt: block.timestamp,
            releasedAt: 0,
            coldChainCompliant: true
        });

        allOrderIds.push(_orderId);

        emit EscrowDeposited(_orderId, _batchId, msg.sender, _farmer, msg.value);
    }

    /**
     * @notice Confirms delivery and automatically releases funds from escrow to the farmer.
     *         Can be triggered by the Buyer upon inspection, or the Admin / Railway Oracle
     *         upon verified destination parcel bay sign-off.
     * @param _orderId Unique order ID
     */
    function confirmDeliveryAndRelease(string memory _orderId) external {
        EscrowOrder storage order = escrowOrders[_orderId];
        require(order.buyer != address(0), "Order not found");
        require(order.status == EscrowStatus.Funded, "Escrow is not currently funded");
        require(
            msg.sender == order.buyer || msg.sender == platformAdmin || msg.sender == railwayOracle,
            "Only buyer, carrier oracle, or platform admin can confirm delivery"
        );

        order.status = EscrowStatus.Released;
        order.releasedAt = block.timestamp;

        // Update batch status
        ProduceBatch storage batch = batches[order.batchId];
        batch.status = BatchStatus.Delivered;

        uint256 payoutAmount = order.amount;

        // Transfer funds to farmer
        (bool success, ) = order.farmer.call{value: payoutAmount}("");
        require(success, "Payout transfer to farmer failed");

        emit DeliveryConfirmed(_orderId, order.batchId, block.timestamp);
        emit EscrowReleased(_orderId, order.farmer, payoutAmount);
    }

    /**
     * @notice Buyer or Farmer can raise a dispute if goods arrive damaged or cold-chain was breached.
     * @param _orderId Unique order ID
     * @param _reason Description of the issue
     */
    function raiseDispute(string memory _orderId, string memory _reason) external {
        EscrowOrder storage order = escrowOrders[_orderId];
        require(order.buyer != address(0), "Order not found");
        require(order.status == EscrowStatus.Funded, "Escrow is not in funded status");
        require(
            msg.sender == order.buyer || msg.sender == order.farmer,
            "Only buyer or farmer can raise a dispute"
        );

        order.status = EscrowStatus.Disputed;
        batches[order.batchId].status = BatchStatus.Disputed;

        emit DisputeRaised(_orderId, msg.sender, _reason);
    }

    /**
     * @notice Platform admin / arbiter resolves dispute (e.g. refunding buyer or splitting payment).
     * @param _orderId Unique order ID
     * @param _buyerRefundAmount Amount refunded to buyer in Wei
     * @param _farmerPayoutAmount Amount paid to farmer in Wei
     * @param _resolutionNotes Arbitration notes
     */
    function resolveDispute(
        string memory _orderId,
        uint256 _buyerRefundAmount,
        uint256 _farmerPayoutAmount,
        string memory _resolutionNotes
    ) external onlyAdmin {
        EscrowOrder storage order = escrowOrders[_orderId];
        require(order.status == EscrowStatus.Disputed, "Order is not in dispute");
        require(
            _buyerRefundAmount + _farmerPayoutAmount <= order.amount,
            "Total allocation cannot exceed deposited escrow"
        );

        order.status = EscrowStatus.Released;
        order.releasedAt = block.timestamp;

        if (_buyerRefundAmount > 0) {
            (bool sBuyer, ) = payable(order.buyer).call{value: _buyerRefundAmount}("");
            require(sBuyer, "Buyer refund transfer failed");
        }

        if (_farmerPayoutAmount > 0) {
            (bool sFarmer, ) = order.farmer.call{value: _farmerPayoutAmount}("");
            require(sFarmer, "Farmer settlement transfer failed");
        }

        emit DisputeResolved(_orderId, order.buyer, _buyerRefundAmount, _resolutionNotes);
    }

    // --- VIEW / AUDIT GETTERS ---

    function getBatch(string memory _batchId) external view returns (
        string memory cropName,
        uint256 quantityKg,
        string memory cropGrade,
        address farmer,
        string memory originStation,
        string memory destinationStation,
        string memory ipfsMetadataHash,
        uint256 harvestTimestamp,
        int256 maxSafeTempCelsius,
        BatchStatus status,
        uint256 logCount
    ) {
        ProduceBatch storage b = batches[_batchId];
        require(b.farmer != address(0), "Batch not found");
        return (
            b.cropName,
            b.quantityKg,
            b.cropGrade,
            b.farmer,
            b.originStation,
            b.destinationStation,
            b.ipfsMetadataHash,
            b.harvestTimestamp,
            b.maxSafeTempCelsius,
            b.status,
            b.logs.length
        );
    }

    function getColdChainLogs(string memory _batchId) external view returns (ColdChainLog[] memory) {
        return batches[_batchId].logs;
    }

    function getEscrowOrder(string memory _orderId) external view returns (
        string memory batchId,
        address buyer,
        address farmer,
        uint256 amount,
        EscrowStatus status,
        uint256 createdAt,
        uint256 releasedAt
    ) {
        EscrowOrder storage o = escrowOrders[_orderId];
        require(o.buyer != address(0), "Order not found");
        return (
            o.batchId,
            o.buyer,
            o.farmer,
            o.amount,
            o.status,
            o.createdAt,
            o.releasedAt
        );
    }

    function setRailwayOracle(address _newOracle) external onlyAdmin {
        require(_newOracle != address(0), "Invalid oracle address");
        railwayOracle = _newOracle;
    }
}
