import { articleSchema, type Article } from "./schemas";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);

const raw: Array<Omit<Article, "slug">> = [
  // === LTIMS Vol 1, Issue 1 ===
  {
    id: "ltims-v1-i1-a01",
    issueId: "ltims-v1-i1",
    title: "Securitisation of Sovereign Assets for Sukuk in Nigeria",
    authors: ["Aishat Abdul-Qadir Zubair"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a02",
    issueId: "ltims-v1-i1",
    title:
      "A Shari'ah Appraisal of Virtual Currencies Based on Historical Perspective, Recent Legal Development and Financial Trends",
    authors: [
      "Badreddine Berrahlia",
      "F. B. Lalaymia",
      "M. Kabir Hassan",
      "Aishath Muneeza",
      "Ismail Mohamed",
    ],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a03",
    issueId: "ltims-v1-i1",
    title:
      "A Critical Analysis of the Legal Framework Addressing Violence Against Women and Marital Rape in Lebanon",
    authors: ["Beata Polok", "Caroline Attie"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a04",
    issueId: "ltims-v1-i1",
    title: "Nikah-Halala in India: Practice, Precept, and Perception",
    authors: ["Mohd Imran"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a05",
    issueId: "ltims-v1-i1",
    title:
      "Ensuring Economic Security for Women After Divorce: A Comparative Analysis of Alimony Rights",
    authors: ["Syeda Izza Maryam Rizvi"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a06",
    issueId: "ltims-v1-i1",
    title:
      "Trial of Civilians by Military Courts in Pakistan: Insights Through Constitutional, Islamic and International Law Lenses",
    authors: ["Amina Karim"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a07",
    issueId: "ltims-v1-i1",
    title: "Islamic Law and the Protection Against Enforced Disappearances",
    authors: ["Heidi Kandiel"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a08",
    issueId: "ltims-v1-i1",
    title:
      "The Role of Majority Muslim Littoral States to Establish a Prosperous and Stable Indian Ocean",
    authors: ["Hasan Yaser Malik"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a09",
    issueId: "ltims-v1-i1",
    title: "Legal Implications of Environmental Crimes in Islamic Jurisprudence",
    authors: ["Iftikhar Hussain Bhat"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-a10",
    issueId: "ltims-v1-i1",
    title:
      "The Jus ad Bellum and Jus in Bello Predicament in the Context of the Israel–Hamas Conflict",
    authors: ["Nehaluddin Ahmad", "Aqilah Walin Ali"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i1-r01",
    issueId: "ltims-v1-i1",
    title:
      "Book Review: Saudi Arabia's Vision 2030, Shariah, and Contemporary Legal Trends",
    authors: ["German Rodriguez Moreno"],
    abstract: "Saudi Arabia’s Vision 2030, Shariah, and Contemporary Legal Trends, Mohammad Bashayreh (ed), Revival Press, UK, 2024, vi + 110 pp. 978-1-917099-00-4 (eBook)",
    type: "book-review",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 2, Issue 1 ===
  {
    id: "ltims-v2-i1-a01",
    issueId: "ltims-v2-i1",
    title:
      "The Evolution and Role of 'Justice, Equity and Good Conscience' under the Anglo-Indian and Pakistani Jurisprudence: An Inquiry into the Past and Present, and Future Towards a Coherent Shari'ah-based Interpretation",
    authors: ["Amr Ibn Munir"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i1-a02",
    issueId: "ltims-v2-i1",
    title:
      "Supporting Working Mothers and Child Development: A Policy Framework for Reforming the Qurrah Programme in Saudi Arabia",
    authors: ["Dalyah Hasanain", "Mariana Dussin"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i1-a03",
    issueId: "ltims-v2-i1",
    title:
      "Diminishing Space of Muslim Personal Law in Post-Independent India: Political Identity, Nation State, and the Impact of Liberal Epistemology",
    authors: ["Mohammad Saif", "Md Nawaz Hasan"],
    abstract:
      "Winner of the 2025 Imran Ahsan Khan Nyazee Prize. Examines how Muslim personal law has been progressively constrained in post-Independence India through the interaction of political identity, the nation-state framework and liberal legal epistemology.",
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i1-a04",
    issueId: "ltims-v2-i1",
    title:
      "Divorce in Saudi Personal Status Law: A Delicate Balance between Individual Rights and Family Stability",
    authors: ["Nawel Ben Sassi", "Nadia Ahmad"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 2, Issue 2 ===
  {
    id: "ltims-v2-i2-a01",
    issueId: "ltims-v2-i2",
    title:
      "Islamic Ethical Principles for Addressing Obesity: A Public Policy Perspective",
    authors: ["Nehaluddin Ahmad", "Sara Haji Ahmad", "Faizah Rahim"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i2-a02",
    issueId: "ltims-v2-i2",
    title: "Mediation in Malaysia: A Solution to the Civil Cases Backlog?",
    authors: ["Hanis Wahed"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i2-a03",
    issueId: "ltims-v2-i2",
    title:
      "Shari'ah Appraisal of Beneficial Ownership: A Qualitative Analysis of Sovereign Ijarah Ṣukuk Structures in Pakistan, Malaysia, and Bahrain",
    authors: [
      "Muhammad Shoaib Cheema",
      "Shafiqul Hassan",
      "Hafiz Ghulam Abbas",
    ],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i2-a04",
    issueId: "ltims-v2-i2",
    title:
      "Ontological Transformations of Human Existence in Virtual Space: An Islamic Ethical and Spiritual Perspective on Divine Presence, Intentionality, and Moral Accountability",
    authors: ["Abdullah Salavati", "Ali Qanavati", "Abdulwasi Olawale"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i2-a05",
    issueId: "ltims-v2-i2",
    title:
      "The Impact of Cultural and Economic Changes in Society on the Functions of Marriage",
    authors: ["Fahimeh Jahanian"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i2-a06",
    issueId: "ltims-v2-i2",
    title:
      "Inheritability of the Right to Accept a Possessory Will: A Critical Analysis of Shiite Jurisprudence and Iranian Legal Doctrine",
    authors: ["Farzaneh Karami", "Javad Sarkhosh"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i2-a07",
    issueId: "ltims-v2-i2",
    title:
      "Forced Marriage: An Analysis of Pakistani Culture in Light of Islamic and Human Rights Law",
    authors: ["Maryam Tariq"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 1, Issue 2 ===
  {
    id: "ltims-v1-i2-a01",
    issueId: "ltims-v1-i2",
    title:
      "Future of Shari'ah in Muslim Majority States and Beyond: A Critical Overview of the Recent Literature",
    authors: ["Mouez Khalfaoui"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a02",
    issueId: "ltims-v1-i2",
    title:
      "A Critical Evaluation of the Jurisprudence of Marriageable Age for Girls in Pakistan",
    authors: ["Amr Ibn Munir"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a03",
    issueId: "ltims-v1-i2",
    title:
      "Succession Rights of Orphaned Grandchildren in Pakistan: An Examination of Prospective or Retrospective Application of Section 4 of Muslim Family Laws Ordinance, 1961 by Pakistani Courts",
    authors: ["Haseeb Fatima"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a04",
    issueId: "ltims-v1-i2",
    title:
      "Concept of Sulh in Islam as Compared to Mediation and its Application in Muslim Societies: A Proposal for Sulh Based Legislation in Pakistan",
    authors: ["Saqib Jawad"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a05",
    issueId: "ltims-v1-i2",
    title:
      "Critical Analysis of Utilisation of Zakat in Islam and in Pakistani Legal System",
    authors: ["Rasham Armab Saikhu"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a06",
    issueId: "ltims-v1-i2",
    title:
      "Is Bulugh or Rushd Required for A Girl's Marriage? A Critical Analysis of the Interpretation of Islamic Law and the Law of Contract by Courts in Pakistan",
    authors: ["Sara Saleem", "Muhammad Waqas"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a07",
    issueId: "ltims-v1-i2",
    title:
      "Does Israel's Assertion as Self-defence in the Israel-Hamas Conflict Justify its Genocidal Actions?",
    authors: ["Nehaluddin Ahmad", "Nazrina Jali"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a08",
    issueId: "ltims-v1-i2",
    title:
      "Protecting Human Life Through Humanitarian Intervention in Islamic Law",
    authors: ["Muhammad Najumuddin Hamdani"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i2-a09",
    issueId: "ltims-v1-i2",
    title:
      "Sustainable Development Goals and International Law: An Analysis of Israel's Actions in Gaza",
    authors: ["Maria Zehra"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 1, Issue 3 ===
  {
    id: "ltims-v1-i3-a01",
    issueId: "ltims-v1-i3",
    title:
      "Is Child Marriage Lawful in Islam? Modern and Classical Positions in the Mirror of Modern International Human Rights",
    authors: ["Mouez Khalfaoui"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-a02",
    issueId: "ltims-v1-i3",
    title:
      "Motherhood and Assisted Reproductive Technologies in the Context of Islamic Law",
    authors: ["Abdul Hafiz Musa Walusimbi", "Manswab Mahsen Abdulrahman"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-a03",
    issueId: "ltims-v1-i3",
    title:
      "Report of the Commission on Marriage and Family Laws in Pakistan: Analytical Examination of its Ijtihad on Succession Rights of Orphaned Grandchildren",
    authors: ["Haseeb Fatima"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-a04",
    issueId: "ltims-v1-i3",
    title:
      "Evaluating the Constitutional Court's Judgment in The Women's Legal Centre Trust v President of the Republic of South Africa and Others: Implications for the Muslim Community in South Africa from a Shari'ah Law Perspective",
    authors: ["Mohamed Hoosain Sungay"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-a05",
    issueId: "ltims-v1-i3",
    title:
      "Muslim Wife's Right to Maintenance in Bangladesh: Analysed Through the Lenses of Shari'ah and Judicial Decisions",
    authors: ["Md. Omar Farque"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-a06",
    issueId: "ltims-v1-i3",
    title:
      "Pakistan's Basic Structure Conundrum",
    authors: ["Amr Ibn Munir"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-a07",
    issueId: "ltims-v1-i3",
    title:
      "Global Constitutionalism, Human Rights, and the Preamble to Pakistan's Constitution",
    authors: ["Muhammad Amin", "Kaif Hasan"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-a08",
    issueId: "ltims-v1-i3",
    title:
      "Rediscovering the Notion of Humanitarian Intervention in International Law: A Need of the Present Time",
    authors: ["Muhammad Najumuddin Hamdani"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-r01",
    issueId: "ltims-v1-i3",
    title:
      "Book Review: The Taliban Courts in Afghanistan: Waging War by Law",
    authors: ["Md Asif Belal Ansari"],
    abstract: "Adam Baczko, The Taliban Courts in Afghanistan: Waging War by Law, Oxford: Oxford University Press 2023, iv + 296 pp, ISBN 978-0-19-889677-7, eISBN 978-0-19-889681-4",
    type: "book-review",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v1-i3-r02",
    issueId: "ltims-v1-i3",
    title:
      "Book Review: Juridical Perspectives between Islam and the West: A Tale of Two Worlds",
    authors: ["Alqama"],
    abstract: "Federico Lorenzo Ramaioli, Juridical Perspectives between Islam and the West: A Tale of Two Worlds, Wakefield: Palgrave Macmillan 2023, 273 pp, ISBN 978-3-031-37843-0, ISBN 978-3-031-37844-7 (eBook).",
    type: "book-review",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 2, Issue 3 ===
  {
    id: "ltims-v2-i3-a01",
    issueId: "ltims-v2-i3",
    title:
      "Legal Pluralism and the Quest for Equality: Rethinking Personal Status Law for Non-Muslims in Egypt",
    authors: ["Yousra Chaaban"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i3-a02",
    issueId: "ltims-v2-i3",
    title:
      "Scientific Crime Investigation and Police Reform in Indonesia: Integrating Technology, Law, and Islamic Ethics for Institutional Transformation",
    authors: ["Edi Saputra Hasibuan", "Adi Nur Rohman"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i3-a03",
    issueId: "ltims-v2-i3",
    title:
      "Gendered Paradigm in Jurisprudential Inference",
    authors: ["Fatemeh Rezaei"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i3-a04",
    issueId: "ltims-v2-i3",
    title:
      "Female Genital Mutilation and Islamic Jurisprudence: Deconstructing Religious Misattributions and Advancing Rights-Based Eradication Strategies",
    authors: ["Ansari Zartab Jabeen", "Nehal Ahmad", "Lubna J. Siddiqui"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i3-a05",
    issueId: "ltims-v2-i3",
    title:
      "Poverty Alleviation as a Mechanism for Realising the Right to Water in Iran: Insights from China's Policy Framework and Implementation",
    authors: ["Farnaz Shirani Bidabadi", "Hossein Kaviar", "Maryam Mousavi"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i3-a06",
    issueId: "ltims-v2-i3",
    title:
      "Tracking the Decline or Progress? An Empirical Assessment of Pakistan's Performance on Fundamental Rights",
    authors: ["Aftab Sohail", "Nurhafilah Musa", "Mohamad Rizal Abd Rahman"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i3-a07",
    issueId: "ltims-v2-i3",
    title:
      "The Real Centres of Gravity: A Critical Review of Faiza Ismail's Islamic Finance Narrative",
    authors: ["Abdulkader Thomas"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i3-r01",
    issueId: "ltims-v2-i3",
    title:
      "Book Review: The Rise of Critical Islam: 10th-13th Century Legal Debate",
    authors: ["Naresh Prajapati", "Juned Ahmad"],
    abstract: "Youcef L. Soufi. The Rise of Critical Islam: 10th–13th Century Legal Debate, New York Oxford University Press, 2023, vii + 274 pp, $75.00. $ 93.33. ISBN 978–0–19–768500–6,eISBN 978–0–19–768502–0 (eBook)",
    type: "book-review",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 2, Issue 4 ===
  {
    id: "ltims-v2-i4-a01",
    issueId: "ltims-v2-i4",
    title:
      "The Need for a Comprehensive Shari'ah-Compliant Benchmark to Mitigate Risks in Islamic Financial Institutions (IFIs)",
    authors: ["Abdurrahman Yazici"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a02",
    issueId: "ltims-v2-i4",
    title:
      "Disenchantment, Ecological Crisis, and the Islamic Tradition",
    authors: ["Faizan Akbar", "Sumaira Gull"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a03",
    issueId: "ltims-v2-i4",
    title:
      "Inheritance Rights of Other Legal Heirs of Predeceased Child under Section 4 of Muslim Family Laws Ordinance 1961: A Critical Analysis of Pakistani Judicial Decisions",
    authors: ["Haseeb Fatima"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a04",
    issueId: "ltims-v2-i4",
    title:
      "Muslims' Awareness and Disposition toward Al-Waṣiyyah (Islamic Will) and Al-Mīʿrāth (Islamic Inheritance Law) in Ibadan, Nigeria",
    authors: ["Mikail Kolawole Abdulsalam", "Abdulrasheed Bello"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a05",
    issueId: "ltims-v2-i4",
    title:
      "Women's Rights to Inheritance in Pakistan: Delusive Relinquishments, Patriarchal Customs, God's Law, and Judicial Precedents",
    authors: ["Muhammad Munir"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a06",
    issueId: "ltims-v2-i4",
    title:
      "Configuration of Ideological Education on Campus in Indonesia: Prevention of Communism Issues through an Integrative Approach of Religion and Pancasila",
    authors: ["Muhammad Turhan Yani", "Mufarrihul Hazin", "Anas Ahmadi", "Raden Roro Nanik Setyowati", "Listyaningsih"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a07",
    issueId: "ltims-v2-i4",
    title:
      "Towards Inclusive Mental Health Governance in Brunei: Legal Reform, Islamic Norms, and Human Rights Obligations",
    authors: ["Norarfan Zainal", "Nehaluddin Ahmad", "Zheimie H. Zamri"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a08",
    issueId: "ltims-v2-i4",
    title:
      "Religious Autonomy and Legislative Overreach: A Critical Analysis of India's Waqf Amendment Act, 2025",
    authors: ["Syed Shahid Rashid", "Showkat Ahmad Wani"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a09",
    issueId: "ltims-v2-i4",
    title:
      "Harmonising and Balancing Faith and Law: Reconceptualisation of Waqf Governance in India in the 21st Century",
    authors: ["Tabinda Anjum", "Sharia Anjum"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v2-i4-a10",
    issueId: "ltims-v2-i4",
    title:
      "Islamic Law of Inheritance in the Age of Generative AI: An Analysis of ChatGPT and DeepSeek",
    authors: ["Shahbaz Ahmad Cheema"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 3, Issue 1 ===
  {
    id: "ltims-v3-i1-a01",
    issueId: "ltims-v3-i1",
    title:
      "Secured Residential Tenancies and Tenancy Regulation in Malaysia: A Maqasid al-Shari'ah Perspective",
    authors: ["Najah Inani Abdul Jalil"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i1-a02",
    issueId: "ltims-v3-i1",
    title:
      "The Incorporation of Religious Legal Institutions within a Secular Legal Framework: On Legal Pluralism in Azerbaijan",
    authors: ["Natig Khalilov"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i1-a03",
    issueId: "ltims-v3-i1",
    title:
      "Securitising Diversity: Ethno-Nationalism, Development, and the Crisis of State Legitimacy in Pakistan",
    authors: ["Malik Muhammad Ali", "Mohd Dino Khairri Shariffuddin"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i1-a04",
    issueId: "ltims-v3-i1",
    title:
      "The Waqf (Amendment) Act 2025 of India: Legal Reforms, Sharīʿah Concerns, and Socio-Political Implications",
    authors: ["Jawwad Ali", "Mohd Owais", "Alaeddine Ziouache"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i1-a05",
    issueId: "ltims-v3-i1",
    title:
      "Synthesis of Divine Ownership and Statutory Regulation: An Analysis of Waqf Jurisprudence in India",
    authors: ["Rajneesh Kumar Patel", "Karishma Kabadwal"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i1-a06",
    issueId: "ltims-v3-i1",
    title:
      "Historical Evolution of Waqf Laws in India: From Legislative Engineering to Governance in Practice",
    authors: ["Safaque Shamim"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 3, Issue 2 (special issue: the Maldives) ===
  {
    id: "ltims-v3-i2-a01",
    issueId: "ltims-v3-i2",
    title:
      "Introduction to the Special Issue: The Maldives at the Crossroads of International Law",
    authors: ["Thamil Venthan Ananthavinayagan", "Nizamuddin Ahmad Siddiqui", "Mohd Imran"],
    type: "editorial",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a02",
    issueId: "ltims-v3-i2",
    title:
      "Informal Empires of the Indian Ocean: The Case of the Maldives as a British Protectorate",
    authors: ["Aminath Rifga Mohamed"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a03",
    issueId: "ltims-v3-i2",
    title:
      "Commodities, Custom, and the Indian Ocean: Trade, Normativity, and the Maldives in Pre-Modern Global Order",
    authors: ["Suha Habeeb"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a04",
    issueId: "ltims-v3-i2",
    title:
      "Universalism Versus Cultural Relativism: The Place of Islamic Shari'ah in the Maldivian Legal System",
    authors: ["Mohammad Sabuj"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a05",
    issueId: "ltims-v3-i2",
    title:
      "Exploring Trade Opportunities for Maldives: An Analysis of SAFTA and Bilateral Arrangements",
    authors: ["Krishna Bhattacharya"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a06",
    issueId: "ltims-v3-i2",
    title:
      "Survival of the Flattest: The Maldives amid Land Reclamation Schemes and the Global Climate Change Regime",
    authors: ["Nuha Mohamed Didi"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a07",
    issueId: "ltims-v3-i2",
    title:
      "The Right of the Maldives to Climate Reparations",
    authors: ["Benoit Mayer"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a08",
    issueId: "ltims-v3-i2",
    title:
      "The Limits of Multi-Agency Regulation: Re-Evaluating Migrant Worker Protection in the Maldives",
    authors: ["Arunika Mishra"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a09",
    issueId: "ltims-v3-i2",
    title:
      "New Weapons for Old Battles: The Maldives' Quest for Equitable and Sustainable Indian Ocean Tuna Management",
    authors: ["Louis McDonough Monroy"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a10",
    issueId: "ltims-v3-i2",
    title:
      "The Maldives' Path to Tax Integrity: BEPS Implementation and International Tax Law Instruments",
    authors: ["Ahsam Ahmed Asim"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i2-a11",
    issueId: "ltims-v3-i2",
    title:
      "Enforcement of Arbitral Awards under the New York Convention: Lessons for the Maldives from International Best Practices",
    authors: ["Wasiq Abass Dar"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === IILGA Vol 1, Issue 1 ===
  {
    id: "iilga-v1-i1-a01",
    issueId: "iilga-v1-i1",
    title:
      "Epistemic Disobedience and the Islamic Legal Tradition: Siyar as a Decolonial Critique of International Law",
    authors: ["Junaid ul Shafi"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a02",
    issueId: "iilga-v1-i1",
    title:
      "Siyar as Another International Law System: From the Indian Ocean to Vietnam - Rewriting the Story of the Formation of Public International Law",
    authors: ["Tran Minh Chien"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a03",
    issueId: "iilga-v1-i1",
    title:
      "Islamic International Law (Siyar) and the International Court of Justice (ICJ): Towards a Pluralist Dialogue in Global Adjudication",
    authors: ["Ali Alabdali"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a04",
    issueId: "iilga-v1-i1",
    title:
      "From Chronicle to Corpus Juris: How Maghāzī (Military Campaign) Became Siyar in Early Islamic Legal Thought",
    authors: ["Oumama E. A. Hamasha"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a05",
    issueId: "iilga-v1-i1",
    title:
      "The Contribution of Imam Muhammad ibn Al-Hassan Al-Shaybani to International Law",
    authors: ["Muhammad Munir"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a06",
    issueId: "iilga-v1-i1",
    title:
      "Safeguarding Honour in Digital Spaces: Islamic International Law (Siyar) and the Global Regulation of Character Assassination",
    authors: ["Ola Ghazi Abbasi", "Raed S. A. Faqir", "Amer Al-Fakhoury"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a07",
    issueId: "iilga-v1-i1",
    title:
      "Between Law and Gesture: Global and Religious Norm Contestation, Artificial Intelligence and Symbolic Diplomacy in Sports Governance",
    authors: ["Lakshmidevi Somanath", "Raju K.D.", "Narendran Thiruthy"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a08",
    issueId: "iilga-v1-i1",
    title:
      "Reclaiming Siyar in Cyberspace: An Islamic Framework for Digital Diplomacy and Global Sovereignty",
    authors: ["Fetra Ardianto"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a09",
    issueId: "iilga-v1-i1",
    title:
      "A Tale of Two Pressures: Islamic Law States and the Timing of Litigation",
    authors: ["Emilia Justyna Powell", "Moritz S. Graefrath", "Benedikt A. Graf"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i1-a10",
    issueId: "iilga-v1-i1",
    title:
      "The Interpretation and Application of Uniform Substantive Law in Shari'ah Courts: A CISG Case Study",
    authors: ["Alshaymaa H. Alharbi"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === IILGA Vol 1, Issue 2 ===
  {
    id: "iilga-v1-i2-a01",
    issueId: "iilga-v1-i2",
    title:
      "Sources of International Law in Light of Siyar: An Analytical Comparative Study between Siyar and Contemporary International Law",
    authors: ["Wael Allam", "Abdelnaser Aljahani", "Jamal Barafi", "Hessa Alnuaimi"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a02",
    issueId: "iilga-v1-i2",
    title:
      "Hijab, Women's Dignity and Ethical Jurisprudence: Insights from Siyar and UNHRC for India and Europe",
    authors: ["Akansha Gupta", "Vijeta"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a03",
    issueId: "iilga-v1-i2",
    title:
      "Rethinking Universality: Human Rights in Conversation with Islamic Legal Thought",
    authors: ["Tonmoy Halder"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a04",
    issueId: "iilga-v1-i2",
    title:
      "Applicability of Principles of Shari'ah under Article 21 of the Rome Statute and Attendant Challenges",
    authors: ["Afeef Abdul Kader"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a05",
    issueId: "iilga-v1-i2",
    title:
      "Sanctity and Sovereignty: The Binding Nature of Treaties in Islamic International Law and Their Contemporary Relevance",
    authors: ["Amr Ibn Munir"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a06",
    issueId: "iilga-v1-i2",
    title:
      "Faith, Sovereignty, and Sustainability in Environmental Governance: A Comparative Study of Islamic Siyar and Secular State Frameworks",
    authors: ["Saurav Narayan", "Basona Khatun", "Puneet Pathak"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a07",
    issueId: "iilga-v1-i2",
    title:
      "From National Victories to Ummah Symbolism: Morocco's Football Achievements and the Rise of Islamic Soft Power",
    authors: ["Imane EL Marzguioui"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a08",
    issueId: "iilga-v1-i2",
    title:
      "From Siyar to Statecraft: Islamic Jurisprudence of Sulh (Reconciliation), Tahkim (Arbitration), Musalaha (Peace-Making) and the Resolution of Interstate Disputes Across Eras",
    authors: ["Nehal Ahmad", "Zartab Ansari Jabeen"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a09",
    issueId: "iilga-v1-i2",
    title:
      "Siyar and the Decolonial Turn in Investment Law: Arab Regionalism and the Reclaiming of Sovereignty",
    authors: ["Sarah Alshahrani"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i2-a10",
    issueId: "iilga-v1-i2",
    title:
      "Digital Sovereignty and Islamic Legal Ethics: Toward a Shari'ah-Based Framework for Cyberspace Governance",
    authors: ["Zainab Waheed Dahham"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === LTIMS Vol 3, Issue 3 ===
  {
    id: "ltims-v3-i3-a01",
    issueId: "ltims-v3-i3",
    title:
      "Revisiting Kelsen's Grundnorm: Theory, Critique, and Its Judicial Fate in Pakistan",
    authors: ["Muhammad Munir"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a02",
    issueId: "ltims-v3-i3",
    title:
      "Islamic Banking in India: Constitutional Constraints, Legal Responses, and Practical Challenges",
    authors: ["Firdaus Bashir", "Aswathy Prakash G", "Gotety Nikhilesh"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a03",
    issueId: "ltims-v3-i3",
    title:
      "Comparative Federalism in Personal Law Regimes: India's Article 371 Exceptions vs Malaysia's State-Level Shari'ah Courts",
    authors: ["Faiz Ayat Ansari", "Anasua Das"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a04",
    issueId: "ltims-v3-i3",
    title:
      "Constitutional Strategies and Challenges for Realising Justice and Social Health (Case Study: Iran's Judiciary)",
    authors: ["Hamed Mohammadi", "Fatemeh Abedi"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a05",
    issueId: "ltims-v3-i3",
    title:
      "Integrating Shari'ah and Statutory Law in Addressing Online Defamation and Privacy Infringement: A Community-Oriented Analysis of Al-Majmaah Governorate",
    authors: ["Hajed A. Alotaibi"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a06",
    issueId: "ltims-v3-i3",
    title:
      "Islamic Finance without Islamic Banks: Legal Constraints on Shari'ah-Compliant Asset Financing in Uzbekistan",
    authors: ["Mahmud Usmon", "Husain Radjapov"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a07",
    issueId: "ltims-v3-i3",
    title:
      "The Concept of Formal Contracts in Islamic Jurisprudence and Its Transformation under Iran's Mandatory Registration Law of Immovable Property Transactions",
    authors: ["Mohammad Hosein Vakili Moghadam"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a08",
    issueId: "ltims-v3-i3",
    title:
      "Waqf Governance in India: Institutional Management, Corruption, and Policy Reform under the Waqf (Amendment) Act, 2025",
    authors: ["Naresh Prajapati"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a09",
    issueId: "ltims-v3-i3",
    title:
      "Gender, Citizenship, and Islamic Law: Women's Authority to Transmit Nationality",
    authors: ["Aqilah Walin Ali", "Nehaluddin Ahmad"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-a10",
    issueId: "ltims-v3-i3",
    title:
      "Compensation for Climate-Change Damage: A Doctrinal Comparative Study of International Responsibility and Ḍamān (Civil Liability or Guarantee) in Islamic Jurisprudence: Egypt as a Case Study",
    authors: ["Osama Hamza Mahmoud Abdelfattah"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "ltims-v3-i3-r01",
    issueId: "ltims-v3-i3",
    title:
      "Book Review: Islamist Political Thought in Turkey",
    authors: ["Ammar Younas"],
    abstract: "Michelangelo Guida. Islamist Political Thought in Turkey. [London: Bloomsbury Academic, 2026. xi + 234 pp. $115.00. ISBN 978-0-7556-5648-6.]",
    type: "book-review",
    accessLevel: "subscriber",
  },

  // === IILGA Vol 1, Issue 3 ===
  {
    id: "iilga-v1-i3-a01",
    issueId: "iilga-v1-i3",
    title:
      "Reclaiming Human Accountability in Algorithmic Warfare: Integrating International Humanitarian Law and Islamic Humanitarian Principles into Global Debates on AI and Armed Conflict",
    authors: ["Ayesha Asim"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i3-a02",
    issueId: "iilga-v1-i3",
    title:
      "Symbolic Gestures and Global Norms in Sports Diplomacy: Between International Sports Law and Fiqh al-Siyar",
    authors: ["Faiz Ayat Ansari", "Shreya Bajpai"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i3-a03",
    issueId: "iilga-v1-i3",
    title:
      "Re-Evaluating Cross-Border Surrogacy in International Law: A Siyar Perspective on Lineage, Commodification and Reproductive Ethics",
    authors: ["Mohd. Nizam Ashraf Khan", "Bhavana Dhoundiyal"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i3-a04",
    issueId: "iilga-v1-i3",
    title:
      "Corporate Liability in Armed Conflicts: International Law and the Islamic Legal Perspective",
    authors: ["Menatalla Mahmoud Mesilhy", "Noma Tariq"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i3-a05",
    issueId: "iilga-v1-i3",
    title:
      "Artificial Intelligence–Generated Child Sexual Abuse Material (AI-CSAM): A Critical Legal Analysis under International Law and Islamic Jurisprudence",
    authors: ["Osama Hamza Mahmoud Abdelfattah", "Mohamed Kamel Mansour Moftah"],
    type: "article",
    accessLevel: "subscriber",
  },

  // === IILGA Vol 1, Issue 4 ===
  {
    id: "iilga-v1-i4-a01",
    issueId: "iilga-v1-i4",
    title:
      "Statelessness in International Law and Islamic Jurisprudence",
    authors: ["Samia Abdellaoui", "Abdelmalek Saad", "Souhila Benamrane"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i4-a02",
    issueId: "iilga-v1-i4",
    title:
      "The Gaza Genocide and the Hypocrisy of International Legal Institutions: A Case Study of Journalistic Suppression and the Ethics of Testimony in Islamic International Law (Siyar)",
    authors: ["Sanya Darakhshan Kishwar", "Mohammed Haris", "Sadqua Khatoon", "Srisoniya Subramoniam"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i4-a03",
    issueId: "iilga-v1-i4",
    title:
      "Reassessing the Legal Threshold of Genocide in the Gaza Conflict: A Comparative Study of International and Islamic International Law (Siyar)",
    authors: ["Saqib Jawad"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i4-a04",
    issueId: "iilga-v1-i4",
    title:
      "Humanitarian Intervention within the Law on the Use of Force: A Comparative Study between International Law and Islamic International Law through the Lens of the Hanafi School",
    authors: ["Suhaib Ahmed Abdul-Mouty"],
    type: "article",
    accessLevel: "subscriber",
  },
  {
    id: "iilga-v1-i4-a05",
    issueId: "iilga-v1-i4",
    title:
      "Water as a Target and a Weapon: Normative Gaps in the Protection of Water Infrastructure under International Humanitarian Law and Islamic Law",
    authors: ["Nehaluddin Ahmad", "Faizah Rahim"],
    type: "article",
    accessLevel: "subscriber",
  },
];

// Slugs are live URLs, fixed when first imported. Where a title has since
// been corrected, pin the original slug here rather than let it follow.
const PINNED_SLUGS: Record<string, string> = {
  "ltims-v2-i4-a04":
    "muslims-awareness-and-disposition-toward-al-wasiyyah-islamic-will-and-al-mirath-",
};

export const articles: Article[] = raw.map((a) =>
  articleSchema.parse({ ...a, slug: PINNED_SLUGS[a.id] ?? slugify(a.title) }),
);

export const articlesByIssue = articles.reduce<Record<string, Article[]>>(
  (acc, article) => {
    (acc[article.issueId] ||= []).push(article);
    return acc;
  },
  {},
);

export function findArticleBySlug(
  issueId: string,
  slug: string,
): Article | undefined {
  return articlesByIssue[issueId]?.find((a) => a.slug === slug);
}
