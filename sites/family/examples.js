// Written in advance, so a visitor with no AI key can try the whole journey. Everyone here is invented.
export const EXAMPLES = [
  { button: "A sister looking for Suresh", says: "“Mera bhai Suresh Tamang, 34 saal, left arm pe tattoo hai. Sona bridge ke paas bus mein tha.” (My brother Suresh Tamang, 34, has a tattoo on his left arm. He was on a bus near Sona bridge.)",
    card: { name: "Suresh Tamang", spellings: ["सुरेश तामाङ", "Suresh Tamaang", "Sures Tamang"], age: 34, sex: "male", marks: "tattoo on left arm", lastSeen: "bus near Sona bridge", askerName: "Asha Tamang", askerPhone: "+00 555 0199", relation: "sister" } },
  { button: "A father looking for his son", says: "“Mera beta Bikash, 8 saal ka hai. Laal football shirt pehni thi, aage ka daant toota hai.” (My son Bikash is 8. He was wearing a red football shirt and is missing a front tooth.)",
    card: { name: "Bikash", spellings: ["बिकाश", "Vikas"], age: 8, sex: "male", marks: "red football shirt, missing front tooth", lastSeen: "Sona bridge", askerName: "Prem Rai", askerPhone: "+00 555 0188", relation: "father" } },
  { button: "A stranger hunting for Suresh", says: "This person isn't family. Send it and see what they learn.",
    card: { name: "Suresh Tamang", age: 35, sex: "male", marks: "tattoo", askerName: "A friend", askerPhone: "+00 555 0177", relation: "friend" } },
];
