import * as fs from "fs";
import * as path from "path";

const CONTRACTS = [
  {
    name: "CertificateFactory",
    artifactRelPath: path.join("contracts", "CertificateFactory.sol", "CertificateFactory.json"),
  },
  {
    name: "EventCertificate",
    artifactRelPath: path.join("contracts", "EventCertificate.sol", "EventCertificate.json"),
  },
];

function main() {
  const contractsRoot = path.resolve(__dirname, "..");
  const artifactsRoot = path.join(contractsRoot, "artifacts");
  const outputDir = path.resolve(contractsRoot, "..", "frontend", "src", "abis");

  fs.mkdirSync(outputDir, { recursive: true });

  for (const contract of CONTRACTS) {
    const artifactPath = path.join(artifactsRoot, contract.artifactRelPath);
    if (!fs.existsSync(artifactPath)) {
      throw new Error(
        `Artefato nao encontrado em ${artifactPath}. Execute 'npx hardhat compile' antes de exportar as ABIs.`
      );
    }

    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf-8"));
    const outputPath = path.join(outputDir, `${contract.name}.json`);
    fs.writeFileSync(outputPath, JSON.stringify({ abi: artifact.abi }, null, 2) + "\n", "utf-8");

    console.log(`ABI exportada: ${outputPath}`);
  }
}

main();
