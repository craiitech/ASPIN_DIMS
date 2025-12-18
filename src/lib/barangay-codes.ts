
export const barangayCodes: { [key: string]: string } = {
  // Odiongan Barangays (A-Y)
  "Amatong": "A",
  "Anahao": "B",
  "Bangon": "C",
  "Batiano": "D",
  "Budiong": "E",
  "Canduyong": "F",
  "Dapawan": "G",
  "Gabawan": "H",
  "Libertad": "I",
  "Ligaya": "J",
  "Liwanag": "K",
  "Liwayway": "L",
  "Malilico": "M",
  "Mayha": "N",
  "Panique": "O",
  "Pato-o": "P",
  "Poctoy": "Q",
  "Progreso Este": "R",
  "Progreso Weste": "S",
  "Rizal": "T",
  "Tabing Dagat": "U",
  "Tabobo-an": "V",
  "Tuburan": "W",
  "Tumingad": "X",
  "Tulay": "Y",
  
};

export function getBarangayCode(barangay: string): string {
    return barangayCodes[barangay] || "XX";
}
