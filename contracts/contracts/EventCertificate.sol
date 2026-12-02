// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract EventCertificate {
    struct Certificate {
        string recipientName;
        uint256 issuedAt;
        uint256 revokedAt;
        bool isValid;
        bool exists;
        string revocationReason;
    }

    string public name;
    string public description;
    string public eventDate;
    uint256 public workloadHours;
    address public organizer;
    address public factory;
    bool public isActive;

    mapping(address => Certificate) private certificates;
    address[] private issuedAddresses;

    event CertificateIssued(
        address indexed eventAddress,
        address indexed recipient,
        string recipientName,
        uint256 issuedAt
    );

    event CertificateRevoked(
        address indexed eventAddress,
        address indexed recipient,
        string reason,
        uint256 revokedAt
    );

    event EventClosed(address indexed eventAddress, uint256 closedAt);

    modifier onlyOrganizer() {
        require(msg.sender == organizer, "Apenas o organizador pode executar esta acao");
        _;
    }

    modifier eventIsActive() {
        require(isActive, "O evento ja foi encerrado");
        _;
    }

    modifier validAddress(address _addr) {
        require(_addr != address(0), "Endereco invalido");
        _;
    }

    modifier notAlreadyIssued(address _recipient) {
        require(!certificates[_recipient].isValid, "Participante ja possui certificado ativo");
        _;
    }

    modifier hasActiveCertificate(address _recipient) {
        require(certificates[_recipient].isValid, "Participante nao possui certificado ativo");
        _;
    }

    constructor(
        string memory _name,
        string memory _description,
        string memory _eventDate,
        uint256 _workloadHours,
        address _organizer,
        address _factory
    ) {
        require(bytes(_name).length > 0, "Nome do evento obrigatorio");
        require(_organizer != address(0), "Endereco do organizador invalido");
        require(_factory != address(0), "Endereco da factory invalido");

        name = _name;
        description = _description;
        eventDate = _eventDate;
        workloadHours = _workloadHours;
        organizer = _organizer;
        factory = _factory;
        isActive = true;
    }

    function issueCertificate(
        address _recipient,
        string memory _recipientName
    )
        external
        onlyOrganizer
        eventIsActive
        validAddress(_recipient)
        notAlreadyIssued(_recipient)
    {
        _issue(_recipient, _recipientName);
    }

    function issueBatchCertificates(
        address[] calldata _recipients,
        string[] calldata _names
    ) external onlyOrganizer eventIsActive {
        require(_recipients.length > 0, "Lista de participantes vazia");
        require(
            _recipients.length == _names.length,
            "Listas de enderecos e nomes devem ter o mesmo tamanho"
        );

        for (uint256 i = 0; i < _recipients.length; i++) {
            _issue(_recipients[i], _names[i]);
        }
    }

    function revokeCertificate(
        address _recipient,
        string memory _reason
    )
        external
        onlyOrganizer
        eventIsActive
        validAddress(_recipient)
        hasActiveCertificate(_recipient)
    {
        Certificate storage cert = certificates[_recipient];
        cert.isValid = false;
        cert.revokedAt = block.timestamp;
        cert.revocationReason = _reason;

        emit CertificateRevoked(address(this), _recipient, _reason, block.timestamp);
    }

    function closeEvent() external onlyOrganizer eventIsActive {
        isActive = false;
        emit EventClosed(address(this), block.timestamp);
    }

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
        )
    {
        Certificate storage cert = certificates[_recipient];
        return (
            cert.isValid,
            cert.exists,
            cert.recipientName,
            cert.issuedAt,
            cert.revokedAt,
            cert.revocationReason
        );
    }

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
        )
    {
        return (
            name,
            description,
            eventDate,
            workloadHours,
            organizer,
            isActive,
            issuedAddresses.length
        );
    }

    function getIssuedAddresses() external view returns (address[] memory) {
        return issuedAddresses;
    }

    function _issue(
        address _recipient,
        string memory _recipientName
    ) internal validAddress(_recipient) notAlreadyIssued(_recipient) {
        require(bytes(_recipientName).length > 0, "Nome do participante obrigatorio");

        Certificate storage cert = certificates[_recipient];
        if (!cert.exists) {
            issuedAddresses.push(_recipient);
        }

        cert.recipientName = _recipientName;
        cert.issuedAt = block.timestamp;
        cert.revokedAt = 0;
        cert.isValid = true;
        cert.exists = true;
        cert.revocationReason = "";

        emit CertificateIssued(address(this), _recipient, _recipientName, block.timestamp);
    }
}
