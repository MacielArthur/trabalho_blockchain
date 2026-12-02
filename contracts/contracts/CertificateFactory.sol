// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./EventCertificate.sol";

interface IEventCertificate {
    function verifyCertificate(
        address _recipient
    )
        external
        view
        returns (
            bool isValid,
            bool exists,
            string memory recipientName,
            uint256 issuedAt,
            uint256 revokedAt,
            string memory revocationReason
        );

    function getEventInfo()
        external
        view
        returns (
            string memory eventName,
            string memory eventDescription,
            string memory date,
            uint256 hoursCount,
            address eventOrganizer,
            bool active,
            uint256 totalIssued
        );
}

contract CertificateFactory {
    struct CertificateValidationResult {
        bool isValid;
        bool exists;
        string recipientName;
        uint256 issuedAt;
        uint256 revokedAt;
        string revocationReason;
        string eventName;
        string eventDescription;
        string eventDate;
        uint256 workloadHours;
        address organizer;
        bool eventIsActive;
        uint256 totalIssued;
    }

    address public owner;
    mapping(address => bool) public isAdmin;
    address[] public deployedEvents;
    mapping(address => bool) public isRegisteredEvent;

    event EventCreated(
        address indexed eventAddress,
        address indexed organizer,
        string name,
        string eventDate,
        uint256 workloadHours,
        uint256 createdAt
    );

    event AdminUpdated(address indexed admin, bool authorized);

    modifier onlyOwner() {
        require(msg.sender == owner, "Apenas o proprietario pode executar esta acao");
        _;
    }

    modifier onlyAdmin() {
        require(
            isAdmin[msg.sender] || msg.sender == owner,
            "Apenas administradores podem executar esta acao"
        );
        _;
    }

    modifier onlyRegisteredEvent(address _eventAddress) {
        require(isRegisteredEvent[_eventAddress], "Evento nao registrado nesta factory");
        _;
    }

    modifier validAddress(address _addr) {
        require(_addr != address(0), "Endereco invalido");
        _;
    }

    modifier validString(string memory _str) {
        require(bytes(_str).length > 0, "Texto obrigatorio");
        _;
    }

    constructor() {
        owner = msg.sender;
        isAdmin[msg.sender] = true;
    }

    function addAdmin(address _admin) external onlyOwner validAddress(_admin) {
        isAdmin[_admin] = true;
        emit AdminUpdated(_admin, true);
    }

    function removeAdmin(address _admin) external onlyOwner validAddress(_admin) {
        require(_admin != owner, "Nao e possivel remover o proprietario");
        isAdmin[_admin] = false;
        emit AdminUpdated(_admin, false);
    }

    function createEvent(
        string memory _name,
        string memory _description,
        string memory _eventDate,
        uint256 _workloadHours,
        address _organizer
    ) external onlyAdmin validString(_name) validAddress(_organizer) returns (address) {
        EventCertificate newEvent = new EventCertificate(
            _name,
            _description,
            _eventDate,
            _workloadHours,
            _organizer,
            address(this)
        );

        address eventAddress = address(newEvent);
        deployedEvents.push(eventAddress);
        isRegisteredEvent[eventAddress] = true;

        emit EventCreated(
            eventAddress,
            _organizer,
            _name,
            _eventDate,
            _workloadHours,
            block.timestamp
        );

        return eventAddress;
    }

    function validateCertificate(
        address _eventAddress,
        address _participant
    )
        external
        view
        onlyRegisteredEvent(_eventAddress)
        validAddress(_participant)
        returns (CertificateValidationResult memory result)
    {
        IEventCertificate eventContract = IEventCertificate(_eventAddress);
        _fillCertificateData(eventContract, _participant, result);
        _fillEventData(eventContract, result);
    }

    function _fillCertificateData(
        IEventCertificate _eventContract,
        address _participant,
        CertificateValidationResult memory _result
    ) private view {
        (
            _result.isValid,
            _result.exists,
            _result.recipientName,
            _result.issuedAt,
            _result.revokedAt,
            _result.revocationReason
        ) = _eventContract.verifyCertificate(_participant);
    }

    function _fillEventData(
        IEventCertificate _eventContract,
        CertificateValidationResult memory _result
    ) private view {
        (
            _result.eventName,
            _result.eventDescription,
            _result.eventDate,
            _result.workloadHours,
            _result.organizer,
            _result.eventIsActive,
            _result.totalIssued
        ) = _eventContract.getEventInfo();
    }

    function getEventSummary(
        address _eventAddress
    )
        external
        view
        onlyRegisteredEvent(_eventAddress)
        returns (
            string memory eventName,
            string memory eventDescription,
            string memory eventDate,
            uint256 workloadHours,
            address organizer,
            bool isActive,
            uint256 totalIssued
        )
    {
        return IEventCertificate(_eventAddress).getEventInfo();
    }

    function getAllEvents() external view returns (address[] memory) {
        return deployedEvents;
    }

    function getEventCount() external view returns (uint256) {
        return deployedEvents.length;
    }
}
