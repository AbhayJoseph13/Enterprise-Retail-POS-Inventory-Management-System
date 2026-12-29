// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SupplyChainLedger
 * @notice Immutable retail supply chain chain-of-custody and provenance audit ledger.
 * Records every custody handoff from farm/factory to retail shelf, temperature logs, and recall triggers.
 */
contract SupplyChainLedger {
    struct Handoff {
        uint256 id;
        string batchNumber;
        string location;
        string handlerName;
        string action;
        string tempCelsius;
        uint256 timestamp;
        bytes32 recordHash;
    }

    struct Recall {
        string batchNumber;
        string reason;
        address initiatedBy;
        uint256 timestamp;
    }

    address public owner;
    uint256 public totalHandoffsCount;
    uint256 public totalRecallsCount;

    // batchNumber => array of Handoffs
    mapping(string => Handoff[]) private batchHandoffs;
    // batchNumber => isRecalled
    mapping(string => bool) public isBatchRecalled;
    // batchNumber => Recall info
    mapping(string => Recall) public recallDetails;

    string[] public registeredBatches;
    mapping(string => bool) private batchExists;

    event HandoffRecorded(
        uint256 indexed id,
        string indexed batchNumber,
        string location,
        string handlerName,
        string action,
        uint256 timestamp
    );

    event BatchRecalled(
        string indexed batchNumber,
        string reason,
        address indexed initiatedBy,
        uint256 timestamp
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /**
     * @notice Records a custody transition or warehouse scan event on-chain
     */
    function recordHandoff(
        string calldata batchNumber,
        string calldata location,
        string calldata handlerName,
        string calldata action,
        string calldata tempCelsius
    ) external returns (uint256) {
        require(bytes(batchNumber).length > 0, "Batch number required");
        require(!isBatchRecalled[batchNumber], "Batch is recalled, no further handoffs allowed");

        totalHandoffsCount++;
        uint256 handoffId = totalHandoffsCount;

        bytes32 hash = keccak256(
            abi.encodePacked(
                handoffId,
                batchNumber,
                location,
                handlerName,
                action,
                block.timestamp
            )
        );

        Handoff memory entry = Handoff({
            id: handoffId,
            batchNumber: batchNumber,
            location: location,
            handlerName: handlerName,
            action: action,
            tempCelsius: tempCelsius,
            timestamp: block.timestamp,
            recordHash: hash
        });

        batchHandoffs[batchNumber].push(entry);

        if (!batchExists[batchNumber]) {
            batchExists[batchNumber] = true;
            registeredBatches.push(batchNumber);
        }

        emit HandoffRecorded(
            handoffId,
            batchNumber,
            location,
            handlerName,
            action,
            block.timestamp
        );

        return handoffId;
    }

    /**
     * @notice Retrieve complete provenance audit trail for a specific SKU batch
     */
    function getBatchHistory(string calldata batchNumber)
        external
        view
        returns (Handoff[] memory)
    {
        return batchHandoffs[batchNumber];
    }

    /**
     * @notice Verify batch integrity and return verification summary
     */
    function verifyBatch(string calldata batchNumber)
        external
        view
        returns (
            bool isValid,
            bool recalled,
            uint256 eventCount,
            uint256 firstLogged,
            uint256 lastLogged
        )
    {
        Handoff[] memory history = batchHandoffs[batchNumber];
        if (history.length == 0) {
            return (false, false, 0, 0, 0);
        }

        return (
            true,
            isBatchRecalled[batchNumber],
            history.length,
            history[0].timestamp,
            history[history.length - 1].timestamp
        );
    }

    /**
     * @notice Instantly flag a batch as recalled across all enterprise supermarket stores
     */
    function triggerRecall(string calldata batchNumber, string calldata reason)
        external
    {
        require(bytes(batchNumber).length > 0, "Batch number required");
        require(!isBatchRecalled[batchNumber], "Batch already recalled");

        isBatchRecalled[batchNumber] = true;
        totalRecallsCount++;

        recallDetails[batchNumber] = Recall({
            batchNumber: batchNumber,
            reason: reason,
            initiatedBy: msg.sender,
            timestamp: block.timestamp
        });

        emit BatchRecalled(batchNumber, reason, msg.sender, block.timestamp);
    }

    /**
     * @notice Global blockchain telemetry stats
     */
    function getStats()
        external
        view
        returns (
            uint256 totalBatches,
            uint256 totalHandoffs,
            uint256 totalRecalls
        )
    {
        return (registeredBatches.length, totalHandoffsCount, totalRecallsCount);
    }
}

