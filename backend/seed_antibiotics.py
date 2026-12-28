"""
100% REAL Antibiotic Study Database grounded strictly in the user's provided files:
  1. THUỐC KHÁNG SINH Y1 2026.pdf (Slide GS.TS. Nguyễn Thanh Bảo & ThS.BS. Lê Thị Ánh Phúc Nhi, 75 trang)
  2. Giáo trình Vi sinh đại cương YDS (Vi Sinh.pdf, trang 31–67)
  3. THUỐC-KHÁNG-SINH-_-SIMSON.pdf (Bảng tổng hợp đối chiếu kháng sinh Y1)

ZERO invented drugs, ZERO omitted groups, full source citations, 8 flashcard types,
distinction pairs, and structured comparison tables!
"""
from .db import now_iso


ANTIBIOTIC_GROUPS = [
    # ========== NHÓM 1: ỨC CHẾ TỔNG HỢP VÁCH TẾ BÀO ==========
    {
        "code": "penicillin",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "β-lactam — Penicillin (4 phân nhóm)",
        "subgroup_name": "Nhân 6-APA (vòng β-lactam + thiazolidine)",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Vòng β-lactam mô phỏng cấu trúc acyl-D-Ala-D-Ala → gắn vào thụ thể PBP (Penicillin-Binding Protein, 3–6 thụ thể trên màng), phong bế enzym transpeptidase tạo cầu nối chéo peptidoglycan và hoạt hóa enzym tự tiêu (autolysin) gây ly giải tế bào đang phân chia.",
        "spectrum": "• Phổ hẹp (Pen G, V): Cầu khuẩn Gr+ (trừ tụ cầu tiết penicillinase), cầu khuẩn Gr-, xoắn khuẩn.\n• Kháng tụ cầu (Methicillin, Oxacillin, Cloxacillin, Dicloxacillin, Nafcillin): MSSA & S. epidermidis tiết penicillinase; KHÔNG tác dụng Gr- (Methicillin kỵ nước không qua được porin).\n• Phổ trung bình / Aminopenicillin (Ampicillin, Amoxicillin): Mở rộng sang Gr- (H. influenzae, E. coli, P. mirabilis), bị β-lactamase phá hủy.\n• Phổ rộng kháng Pseudomonas (Carbenicillin, Ticarcillin, Mezlocillin, Piperacillin): Mạnh trên P. aeruginosa, Enterobacter, Klebsiella, Proteus + giữ hoạt tính trên Gr+ & Listeria.",
        "special_features": "Penicillin G bị dịch vị phá hủy (chỉ tiêm); Penicillin V, Cloxacillin, Amoxicillin bền acid (uống được). Nafcillin thải trừ chủ yếu không qua thận (qua gan/mật). Enzym amidase cắt chuỗi bên R tạo 6-APA bán tổng hợp (1959); enzym β-lactamase (penicillinase) cắt mở vòng β-lactam thành penicillinoid acid mất tác dụng.",
        "adverse_effects": "Phản ứng quá mẫn / dị ứng (nổi mẩn, phù Quincke, sốc phản vệ — có dị ứng chéo giữa các β-lactam), rối loạn tiêu hóa, tiêu chảy, viêm đại tràng giả mạc, độc thần kinh (liều cao gây co giật), rối loạn đông máu / chảy máu (Carboxypenicillin/Ureidopenicillin), độc thận (viêm thận kẽ với Methicillin).",
        "distinction_points": "Phân biệt 2 cách phân nhóm: Slide 2026 chia 4 nhóm theo phổ (BYT 2015); Giáo trình tr. 40 chia 4 nhóm theo tính bền β-lactamase & acid (1986). KHÔNG dùng Penicillin trị Mycoplasma (không có vách) hoặc MRSA (đổi PBP2 → PBP2a).",
        "clinical_pearls": "Phối hợp Ampicillin/Sulbactam, Amoxicillin/Clavulanate, Piperacillin/Tazobactam để bảo vệ khỏi β-lactamase cổ điển. Phối hợp Penicillin + Aminoglycoside tạo tác dụng HIỆP ĐỒNG (phá vách giúp Aminoglycoside dễ vào bào tương).",
        "slide_vs_book_note": "Slide 2026 (tr. 10) chia 4 nhóm theo phổ kháng khuẩn (BYT 2015) và khoanh đỏ nhấn mạnh: Ampicillin, Amoxicillin, Ticarcillin, Piperacillin. Giáo trình (tr. 40) chia 4 nhóm theo phân loại 1986.",
        "source_ref": "Slide KS 2026 tr. 8–10, 16, 75; Giáo trình tr. 33, 39–41; Simson tr. 1–2",
        "drugs": [
            ("Penicillin G (Benzylpenicillin)", "Nhóm 1 — Phổ hẹp (tự nhiên)", "Tiêm (IM/IV)", 0, "Cầu khuẩn Gr+, cầu khuẩn Gr-, xoắn khuẩn; không trị được tụ cầu tiết penicillinase & Gr- đường ruột", "Bị acid dịch vị phá hủy (không uống được); Fleming phát hiện 1928, Florey & Chain dùng lâm sàng 1941", "Dị ứng, sốc phản vệ", "Slide 10; Sách tr. 39–40"),
            ("Penicillin V (Phenoxymethylpenicillin)", "Nhóm 1 — Phổ hẹp (tự nhiên)", "Uống", 0, "Tương tự Penicillin G (cầu khuẩn Gr+ nhạy cảm)", "Bền acid dịch vị → dùng đường uống", "Dị ứng, rối loạn tiêu hóa", "Slide 10; Sách tr. 40"),
            ("Methicillin", "Nhóm 2 — Kháng penicillinase tụ cầu", "Tiêm", 0, "MSSA, S. epidermidis tiết penicillinase; KHÔNG tác dụng Gr-", "Kỵ nước → không qua kênh porin Gr-; chuẩn xác định MRSA (Methicillin-Resistant S. aureus)", "Viêm thận kẽ, dị ứng", "Slide 10; Sách tr. 57"),
            ("Oxacillin", "Nhóm 2 — Kháng penicillinase tụ cầu", "Tiêm / Uống", 0, "Tụ cầu vàng MSSA tiết penicillinase", "Gắn PBP trên peptidoglycan; kháng penicillinase nhưng mất tác dụng trên MRSA (PBP2a)", "Dị ứng, tăng men gan", "Slide 10; Simson tr. 1"),
            ("Cloxacillin", "Nhóm 2 — Kháng penicillinase tụ cầu", "Uống", 0, "Tụ cầu vàng MSSA tiết penicillinase", "Bền với acid dịch vị & penicillinase tụ cầu", "Rối loạn tiêu hóa, dị ứng", "Slide 10; Sách tr. 40"),
            ("Dicloxacillin", "Nhóm 2 — Kháng penicillinase tụ cầu", "Uống", 0, "Tụ cầu vàng MSSA tiết penicillinase", "Bền acid dịch vị & kháng penicillinase", "Rối loạn tiêu hóa, dị ứng", "Slide 10"),
            ("Nafcillin", "Nhóm 2 — Kháng penicillinase tụ cầu", "Tiêm", 0, "Tụ cầu vàng MSSA; KHÔNG tác dụng Gr-", "Bài tiết chủ yếu KHÔNG QUA THẬN (qua gan/mật) → không cần chỉnh liều suy thận", "Viêm tĩnh mạch, giảm bạch cầu", "Slide 10; Sách tr. 40–41"),
            ("Ampicillin", "Nhóm 3 — Aminopenicillin (phổ trung bình)", "Uống / Tiêm", 1, "Mở rộng Gr- (H. influenzae, E. coli, P. mirabilis) + Enterococcus, Listeria", "Bị β-lactamase phá hủy → hay phối hợp Sulbactam; thấm dịch não tủy khi viêm màng não", "Phát ban da, tiêu chảy, dị ứng", "Slide 10 (khoanh đỏ); Sách tr. 40"),
            ("Amoxicillin", "Nhóm 3 — Aminopenicillin (phổ trung bình)", "Uống", 1, "Tương tự Ampicillin (H. influenzae, E. coli, P. mirabilis, cầu khuẩn Gr+)", "Bền acid, hấp thu đường uống tốt hơn Ampicillin; hay phối hợp Acid clavulanic (Augmentin)", "Tiêu chảy, phát ban, dị ứng", "Slide 10 (khoanh đỏ); Sách tr. 40"),
            ("Carbenicillin", "Nhóm 4 — Carboxypenicillin (kháng Pseudomonas)", "Tiêm", 0, "Mở rộng sang P. aeruginosa, Enterobacter, Proteus; yếu hơn Piperacillin trên Pseudomonas", "Nhóm kháng trực khuẩn mủ xanh", "Chảy máu/rối loạn tiểu cầu, hạ K+ máu", "Slide 10"),
            ("Ticarcillin", "Nhóm 4 — Carboxypenicillin (kháng Pseudomonas)", "Tiêm", 1, "P. aeruginosa, Enterobacter, Proteus + cầu khuẩn Gr+ & Listeria", "Mạnh hơn Ampicillin trên Gr+, yếu hơn Piperacillin trên Pseudomonas; hay phối hợp Clavulanate", "Rối loạn đông máu, dị ứng", "Slide 10 (khoanh đỏ)"),
            ("Mezlocillin", "Nhóm 4 — Ureidopenicillin (kháng Pseudomonas)", "Tiêm", 0, "Mạnh trên P. aeruginosa, Klebsiella & nhiều trực khuẩn Gr-", "Chuỗi bên cồng kềnh nên qua kênh porin chậm hơn β-lactam nhỏ", "Dị ứng, rối loạn đông máu", "Slide 10; Sách tr. 57"),
            ("Piperacillin", "Nhóm 4 — Ureidopenicillin (kháng Pseudomonas)", "Tiêm", 1, "RẤT MẠNH trên P. aeruginosa, Klebsiella + giữ phổ cầu khuẩn Gr+ & Listeria", "Phối hợp kinh điển với Tazobactam (Pip-Tazo) trị nhiễm khuẩn bệnh viện nặng", "Dị ứng, giảm tiểu cầu, rối loạn đông máu", "Slide 10 (khoanh đỏ); Sách tr. 40"),
        ]
    },
    {
        "code": "cephalosporin_g12",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "β-lactam — Cephalosporin Thế hệ 1 & 2 (gồm Cephamycin)",
        "subgroup_name": "Nhân 7-ACA từ nấm Cephalosporium",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Gắn thụ thể PBP, ức chế transpeptidase tổng hợp vách peptidoglycan và hoạt hóa autolysin tương tự Penicillin.",
        "spectrum": "• Thế hệ 1 (Cefazolin, Cephalexin, Cefadroxil, Cephradine, Cephalothin, Cephapirin): Mạnh trên cầu khuẩn Gr+ (TRỪ Enterococci, S. epidermidis & MRSA); trung bình/yếu trên Gr- (E. coli, K. pneumoniae, P. mirabilis); kỵ khí khoang miệng NHƯNG KHÔNG trị B. fragilis.\n• Thế hệ 2 chính (Cefuroxim, Cefaclor, Cefprozil, Cefamandole, Cefonicid, Ceforanid): Mạnh hơn TH1 trên Gr- (H. influenzae, M. catarrhalis) và bền hơn với β-lactamase cổ điển; KHÔNG tác dụng P. aeruginosa & Acinetobacter.\n• Phân nhóm Cephamycin — TH2 (Cefoxitin, Cefotetan, Cefmetazole, Flomoxef — nguồn gốc nấm Actinomyces): Tác dụng CAO trên kỵ khí B. fragilis và bền với ESBL.",
        "special_features": "TH1 KHÔNG thấm vào hệ TKTW → KHÔNG dùng trị viêm màng não. Quy luật 'Cephalosporin Trick': từ TH1 → TH3 giảm dần Gr+ và tăng mạnh dần Gr-. Cefoxitin/Cefotetan chuyên trị nhiễm khuẩn hỗn hợp kỵ khí (viêm phúc mạc, viêm vùng chậu).",
        "adverse_effects": "Dị ứng (có tỷ lệ nhỏ dị ứng chéo với Penicillin), viêm tĩnh mạch tại chỗ tiêm, rối loạn tiêu hóa, tiêu chảy, tăng men gan thoáng qua.",
        "distinction_points": "Cả TH1 và TH2 đều KHÔNG diệt được Pseudomonas aeruginosa, Enterococcus và MRSA. Chỉ phân nhóm Cephamycin (Cefoxitin, Cefotetan) diệt tốt kỵ khí Bacteroides fragilis!",
        "clinical_pearls": "Cefazolin là thuốc hàng đầu dự phòng phẫu thuật sạch. Cefoxitin/Cefotetan dùng cho nhiễm khuẩn ổ bụng – vùng chậu có kỵ khí B. fragilis.",
        "slide_vs_book_note": "Slide 2026 (tr. 11) khoanh đỏ: Cefazolin, Cephalexin (TH1); Cefaclor, Cefprozil, Cefuroxim, Cefoxitin, Cefotetan (TH2). Simson liệt kê thêm Cephalothin, Cephapirin, Cefamandole.",
        "source_ref": "Slide KS 2026 tr. 11, 13; Giáo trình tr. 41–43; Simson tr. 1",
        "drugs": [
            ("Cefazolin", "Cephalosporin Thế hệ 1", "Tiêm (IV/IM)", 1, "Mạnh trên cầu khuẩn Gr+ (MSSA, Streptococci), E. coli, K. pneumoniae, P. mirabilis", "KHÔNG qua hàng rào máu não; thuốc hàng đầu dự phòng phẫu thuật", "Dị ứng, viêm tĩnh mạch", "Slide 11 (khoanh đỏ); Sách tr. 42"),
            ("Cephalexin", "Cephalosporin Thế hệ 1", "Uống", 1, "Cầu khuẩn Gr+ (MSSA, Streptococci); KHÔNG trị Enterococcus & MRSA", "Cephalosporin TH1 đường uống phổ biến nhất", "Rối loạn tiêu hóa, phát ban", "Slide 11 (khoanh đỏ); Sách tr. 42"),
            ("Cefadroxil", "Cephalosporin Thế hệ 1", "Uống", 0, "Cầu khuẩn Gr+ nhạy cảm", "Dùng đường uống", "Rối loạn tiêu hóa, dị ứng", "Slide 11; Sách tr. 42"),
            ("Cephradine", "Cephalosporin Thế hệ 1", "Uống / Tiêm", 0, "Cầu khuẩn Gr+ nhạy cảm", "KHÔNG thấm dịch não tủy", "Dị ứng, tiêu chảy", "Slide 11; Simson tr. 1"),
            ("Cefuroxim", "Cephalosporin Thế hệ 2", "Uống / Tiêm", 1, "Mở rộng Gr- (H. influenzae, M. catarrhalis) + Gr+; KHÔNG trị Pseudomonas", "Bền với β-lactamase cổ điển; hay dùng nhiễm khuẩn hô hấp", "Tiêu chảy, dị ứng", "Slide 11 (khoanh đỏ); Sách tr. 42"),
            ("Cefaclor", "Cephalosporin Thế hệ 2", "Uống", 1, "H. influenzae, cầu khuẩn Gr+; KHÔNG trị Pseudomonas", "Đường uống trị nhiễm khuẩn hô hấp trên/dưới", "Phản ứng giống bệnh huyết thanh, tiêu chảy", "Slide 11 (khoanh đỏ); Sách tr. 42"),
            ("Cefprozil", "Cephalosporin Thế hệ 2", "Uống", 1, "Tương tự Cefuroxim, Cefaclor", "Bền β-lactamase cổ điển", "Tiêu chảy, dị ứng", "Slide 11 (khoanh đỏ)"),
            ("Cefoxitin", "Cephalosporin Thế hệ 2 (Cephamycin)", "Tiêm", 1, "Mạnh trên kỵ khí Bacteroides fragilis + trực khuẩn Gr-; bền ESBL", "Dẫn xuất Cephamycin từ nấm Actinomyces; trị viêm phúc mạc, viêm vùng chậu; KHÔNG thấm TKTW", "Dị ứng, tiêu chảy", "Slide 11 (khoanh đỏ); Sách tr. 42–43"),
            ("Cefotetan", "Cephalosporin Thế hệ 2 (Cephamycin)", "Tiêm", 1, "Mạnh trên kỵ khí B. fragilis + Gr-; bền ESBL", "KHÔNG trị viêm màng não do S. pneumoniae; trị nhiễm khuẩn hỗn hợp kỵ khí", "Hiệu ứng giống Disulfiram, rối loạn đông máu", "Slide 11 (khoanh đỏ); Sách tr. 42–43"),
        ]
    },
    {
        "code": "cephalosporin_g345",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "β-lactam — Cephalosporin Thế hệ 3, 4, 5 & Cefiderocol (2026)",
        "subgroup_name": "Phổ rộng Gr-, chống Pseudomonas, chống MRSA & Siderophore",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Gắn PBP ức chế tổng hợp peptidoglycan. Riêng Cefiderocol (Cập nhật Slide 2026) là Siderophore Cephalosporin gắn gốc catechol bắt ion Fe³⁺ đi qua kênh vận chuyển sắt vào nội bào kiểu 'Con ngựa thành Troy', vượt qua mất porin và bơm đẩy.",
        "spectrum": "• Thế hệ 3 (Cefotaxim, Ceftriaxon, Ceftazidim, Cefoperazon, Cefpodoxim, Cefdinir, Cefixim, Ceftibuten...): Giảm Gr+ (ngoại trừ S. pneumoniae), RẤT MẠNH trên Enterobacteriaceae. Riêng Ceftazidim & Cefoperazon diệt được P. aeruginosa. Đa số TH3 (TRỪ Cefoperazon) thấm tốt vào dịch não tủy!\n• Thế hệ 4 (Cefepime, Cefpirome): Phổ rộng mạnh CẢ Gr+ (MSSA, Streptococci) LẪN Gr- gồm Enterobacteriaceae & P. aeruginosa; bền với AmpC cảm ứng (trị được Enterobacter/Citrobacter kháng TH3) nhưng KHÔNG bền với KPC.\n• Thế hệ 5 (Ceftaroline, Ceftobiprole): ĐIỂM VÀNG — diệt được MRSA & phế cầu kháng penicillin (Ceftobiprole thêm E. faecalis); NHƯNG KHÔNG tốt trên P. aeruginosa, Acinetobacter và VK sinh ESBL!\n• Cefiderocol (Slide 2026 tr. 14): Diệt vi khuẩn Gram âm đa kháng (MDR/XDR), bền với hầu hết β-lactamase kể cả carbapenemase.",
        "special_features": "Tất cả Cephalosporin TH1–TH4 đều KHÔNG diệt được MRSA và KHÔNG diệt được Enterococcus; chỉ TH5 (Ceftaroline, Ceftobiprole) diệt được MRSA! Cả TH1–TH5 đều bị phá hủy bởi men ESBL!",
        "adverse_effects": "Dị ứng, rối loạn tiêu hóa, viêm đại tràng giả mạc, bội nhiễm nấm; Ceftriaxon gây sỏi mật giả ở trẻ nhỏ / vàng da nhân não sơ sinh; Cefepime gây độc thần kinh ở bệnh nhân suy thận.",
        "distinction_points": "BẪY THI CỰC LỚN: (1) Ceftazidime & Cefoperazone (TH3) + Cefepime (TH4) diệt Pseudomonas; Ceftriaxone & Cefotaxime KHÔNG diệt Pseudomonas! (2) Cefoperazone là thuốc TH3 KHÔNG thấm dịch não tủy tốt! (3) TH5 (Ceftaroline) diệt được MRSA nhưng KHÔNG diệt được Pseudomonas và KHÔNG trị ESBL! (4) Vi khuẩn tiết AmpC cảm ứng kháng TH1–3 nhưng CÒN NHẠY Cefepime (TH4)!",
        "clinical_pearls": "Viêm màng não mủ do Gr-/phế cầu → Cefotaxime, Ceftriaxone hoặc Cefepime. Viêm phổi bệnh viện nghi E. coli hoặc MRSA (chưa có KSĐ) → Ceftaroline / Ceftobiprole (Câu hỏi Y20 & Clicker!).",
        "slide_vs_book_note": "Slide 2026 (tr. 12 & 14) khoanh đỏ Cefotaxim, Ceftriaxon, Ceftazidim, Cefoperazon, Cefpodoxim, Cefdinir, Cefepime và BỔ SUNG MỚI HOÀN TOÀN Cefiderocol (tr. 14, không có trong Giáo trình 2021!).",
        "source_ref": "Slide KS 2026 tr. 12–14; Giáo trình tr. 43–44; Simson tr. 1",
        "drugs": [
            ("Cefotaxim", "Cephalosporin Thế hệ 3", "Tiêm", 1, "Mạnh trên Enterobacteriaceae & S. pneumoniae; KHÔNG diệt Pseudomonas", "Thấm tốt hàng rào máu não → trị viêm màng não mủ; bị hủy bởi ESBL & AmpC", "Dị ứng, tiêu chảy", "Slide 12 (khoanh đỏ); Sách tr. 43"),
            ("Ceftriaxon", "Cephalosporin Thế hệ 3", "Tiêm (1 lần/ngày)", 1, "Enterobacteriaceae, S. pneumoniae, Neisseria; KHÔNG diệt Pseudomonas", "Thấm rất tốt dịch não tủy (trị viêm màng não); t1/2 dài; bị hủy bởi ESBL", "Sỏi mật giả, đẩy bilirubin ở sơ sinh", "Slide 12 (khoanh đỏ); Sách tr. 43"),
            ("Ceftazidim", "Cephalosporin Thế hệ 3 (chống Pseudomonas)", "Tiêm", 1, "MẠNH trên P. aeruginosa & trực khuẩn Gr-; yếu trên cầu khuẩn Gr+", "Thấm TKTW; phối hợp Ceftazidime-Avibactam trị KPC & OXA-48 (Slide 71)", "Dị ứng, rối loạn tiêu hóa", "Slide 12 (khoanh đỏ), 71; Sách tr. 43"),
            ("Cefoperazon", "Cephalosporin Thế hệ 3 (chống Pseudomonas)", "Tiêm", 1, "Có tác dụng trên P. aeruginosa & Gr-", "NGOẠI LỆ TH3: KHÔNG thấm tốt vào dịch não tủy (không dùng trị viêm màng não); hay phối hợp Sulbactam", "Rối loạn đông máu (giảm prothrombin), hiệu ứng Disulfiram", "Slide 12 (khoanh đỏ); Sách tr. 43"),
            ("Cefpodoxim", "Cephalosporin Thế hệ 3", "Uống", 1, "Enterobacteriaceae, H. influenzae, S. pneumoniae", "Cephalosporin TH3 đường uống", "Tiêu chảy, buồn nôn", "Slide 12 (khoanh đỏ)"),
            ("Cefdinir", "Cephalosporin Thế hệ 3", "Uống", 1, "Tương tự Cefpodoxim", "Cephalosporin TH3 đường uống", "Tiêu chảy, phân đổi màu đỏ khi uống cùng sắt", "Slide 12 (khoanh đỏ)"),
            ("Cefixime", "Cephalosporin Thế hệ 3", "Uống", 0, "Trực khuẩn Gr-, Neisseria gonorrhoeae; yếu trên tụ cầu", "Đường uống phổ biến (Simson tr. 1)", "Tiêu chảy, rối loạn tiêu hóa", "Simson tr. 1"),
            ("Cefepime", "Cephalosporin Thế hệ 4", "Tiêm", 1, "Phổ rộng mạnh cả Gr+ (MSSA, Streptococci), Enterobacteriaceae & P. aeruginosa", "Duy nhất TH4 dùng ở Mỹ; BỀN với AmpC cảm ứng; thấm tốt TKTW (trị viêm màng não); KHÔNG bền KPC", "Độc thần kinh ở suy thận, dị ứng", "Slide 12 (khoanh đỏ); Sách tr. 43"),
            ("Cefpirome", "Cephalosporin Thế hệ 4", "Tiêm", 0, "Tương tự Cefepime (Gr+, Gr-, P. aeruginosa)", "Dùng ngoài nước Mỹ; bền AmpC", "Dị ứng, rối loạn tiêu hóa", "Slide 12; Sách tr. 43"),
            ("Ceftaroline", "Cephalosporin Thế hệ 5 (chống MRSA)", "Tiêm", 1, "DIỆT ĐƯỢC MRSA & phế cầu kháng Pen; KHÔNG diệt P. aeruginosa, Acinetobacter, ESBL", "Gắn ái lực cao với PBP2a của MRSA! Trị NK da/mô mềm & viêm phổi cộng đồng", "Tiêu chảy, phát ban, test Coombs (+)", "Slide 12; Sách tr. 44"),
            ("Ceftobiprole", "Cephalosporin Thế hệ 5 (chống MRSA)", "Tiêm", 0, "MRSA, phế cầu kháng Pen VÀ có thêm tác dụng trên Enterococcus faecalis", "Không tốt trên P. aeruginosa / Acinetobacter / ESBL", "Buồn nôn, rối loạn vị giác, tiêu chảy", "Slide 12; Sách tr. 44"),
            ("Cefiderocol", "Siderophore Cephalosporin (Mới 2026)", "Tiêm", 1, "Vi khuẩn Gram âm đa kháng (MDR/XDR), bền cả carbapenemase", "Cập nhật Slide 2026 (tr. 14): Nhánh catechol gắn Fe³⁺ chui qua kênh sắt-siderophore kiểu 'Con ngựa thành Troy'", "Tiêu chảy, tăng men gan, hạ K+ máu", "Slide KS 2026 tr. 14"),
        ]
    },
    {
        "code": "monobactam",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "β-lactam — Monobactam (Aztreonam)",
        "subgroup_name": "Vòng β-lactam đơn độc duy nhất",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Gắn chọn lọc PBP3 của trực khuẩn Gram âm hiếu khí, ức chế tổng hợp vách tế bào.",
        "spectrum": "CHỈ tác dụng trên TRỰC KHUẨN GRAM ÂM HIẾU KHÍ (bao gồm cả Pseudomonas aeruginosa). KHÔNG có tác dụng trên vi khuẩn Gram dương và KHÔNG có tác dụng trên vi khuẩn kỵ khí.",
        "special_features": "KHÔNG (hoặc cực hiếm) gây dị ứng chéo ở người dị ứng nặng với Penicillin! Bền với Metallo-β-lactamase (MBL như NDM-1) nhưng bị ESBL phá hủy → phối hợp Aztreonam-Avibactam (Slide 71) diệt được cả CPE sinh MBL!",
        "adverse_effects": "Rất ít độc tính; phản ứng tại chỗ tiêm, phát ban nhẹ, tăng men gan thoáng qua.",
        "distinction_points": "BẪY KINH ĐIỂN: Aztreonam là 'ảnh gương đối lập' của Vancomycin — Vancomycin CHỈ diệt Gram (+), còn Aztreonam CHỈ diệt trực khuẩn Gram (-) hiếu khí!",
        "clinical_pearls": "Lựa chọn an toàn thay thế cho bệnh nhân dị ứng nặng với Penicillin bị nhiễm trực khuẩn Gram âm hiếu khí.",
        "slide_vs_book_note": "Slide 2026 tr. 8 & 71 cập nhật thêm phối hợp Aztreonam-Avibactam diệt được cả CPE sinh KPC, MBL (NDM) và OXA-48.",
        "source_ref": "Slide KS 2026 tr. 8, 71; Giáo trình tr. 44; Simson tr. 1",
        "drugs": [
            ("Aztreonam", "Monobactam (duy nhất)", "Tiêm", 1, "CHỈ trực khuẩn Gram âm hiếu khí (kể cả P. aeruginosa); KHÔNG Gr+, KHÔNG kỵ khí", "Không dị ứng chéo Penicillin; bền với MBL (NDM) nhưng bị hủy bởi ESBL", "Ít độc, dị ứng rất hiếm", "Slide 8, 71; Sách tr. 44"),
        ]
    },
    {
        "code": "carbapenem",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "β-lactam — Carbapenem",
        "subgroup_name": "Nhóm β-lactam phổ rộng nhất & bền ESBL/AmpC",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Gắn ái lực rất cao với nhiều thụ thể PBP (đặc biệt PBP2), ức chế mạnh tổng hợp vách peptidoglycan.",
        "spectrum": "PHỔ RỘNG NHẤT trong họ β-lactam: diệt mạnh cả vi khuẩn Gram dương (trừ MRSA & Enterococcus faecium), trực khuẩn Gram âm (kể cả vi khuẩn sinh ESBL & AmpC) và vi khuẩn kỵ khí (kể cả Bacteroides fragilis).",
        "special_features": "• Imipenem bị enzym dehydropeptidase-1 (DHP-1) ở ống thận thủy phân mất hoạt tính và tạo chất độc thận → BẮT BUỘC phối hợp Cilastatin (chất ức chế DHP-1).\n• Meropenem & Doripenem BỀN với DHP-1 (không cần Cilastatin), ít gây co giật hơn Imipenem, thấm tốt TKTW (Meropenem trị viêm màng não tốt!).\n• Ertapenem: t1/2 dài tiêm 1 lần/ngày NHƯNG KHÔNG có tác dụng trên Pseudomonas aeruginosa và Acinetobacter!",
        "adverse_effects": "Động kinh / co giật (cao nhất ở Imipenem, nhất là ở bệnh nhân suy thận hoặc có bệnh lý TKTW), dị ứng (có thể dị ứng chéo Penicillin), rối loạn tiêu hóa, tiêu chảy.",
        "distinction_points": "3 BẪY THI HAY RA NHẤT: (1) Carbapenem là lựa chọn hàng đầu cho E. coli/K. pneumoniae sinh ESBL (+) và AmpC (+); (2) Carbapenem KHÔNG diệt được MRSA!; (3) Ertapenem KHÔNG diệt được Pseudomonas & Acinetobacter (khác Imipenem, Meropenem, Doripenem)!",
        "clinical_pearls": "Viêm màng não cần Carbapenem → chọn Meropenem (ít co giật, thấm TKTW tốt). Không dùng Imipenem đơn độc — luôn ở dạng Imipenem/Cilastatin.",
        "slide_vs_book_note": "Slide 2026 tr. 15 & 71 cập nhật thêm Imipenem-cilastatin-relebactam và Meropenem-vaborbactam trị vi khuẩn sinh KPC.",
        "source_ref": "Slide KS 2026 tr. 8, 15, 71; Giáo trình tr. 44–45; Simson tr. 1",
        "drugs": [
            ("Imipenem (+ Cilastatin)", "Carbapenem", "Tiêm", 1, "Gr+, Gr- (gồm Pseudomonas, ESBL, AmpC), kỵ khí (B. fragilis); KHÔNG trị MRSA", "Bắt buộc phối hợp Cilastatin ức chế enzym dehydropeptidase-1 ở ống thận; tránh ở người suy thận nặng/nguy cơ động kinh", "Co giật/động kinh (cao nhất nhóm), buồn nôn, dị ứng", "Slide 15; Sách tr. 44–45"),
            ("Meropenem", "Carbapenem", "Tiêm", 1, "Phổ tương tự Imipenem (kể cả Pseudomonas, ESBL, kỵ khí); KHÔNG trị MRSA", "Bền với DHP-1 (không cần Cilastatin); thấm tốt dịch não tủy → trị viêm màng não; ít gây co giật hơn Imipenem", "Tiêu chảy, phát ban, ít co giật hơn Imipenem", "Slide 15; Sách tr. 45"),
            ("Ertapenem", "Carbapenem", "Tiêm (1 lần/ngày)", 1, "ESBL, Enterobacteriaceae, Gr+, kỵ khí — NGOẠI LỆ: KHÔNG diệt P. aeruginosa & Acinetobacter!", "Thời gian bán thải dài, tiêm 1 lần/ngày; không dùng cho NK bệnh viện nghi Pseudomonas", "Tiêu chảy, viêm tĩnh mạch", "Slide 15; Sách tr. 45"),
            ("Doripenem", "Carbapenem", "Tiêm", 0, "Tương tự Meropenem, hoạt tính tốt trên P. aeruginosa", "Bền với DHP-1; ít gây co giật", "Đau đầu, tiêu chảy, phát ban", "Slide 15; Sách tr. 45"),
        ]
    },
    {
        "code": "bli_combos",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "Chất ức chế β-lactamase (BLI) & 8 cặp BL/BLI mới (Slide 2026)",
        "subgroup_name": "Cổ điển (Clavulanate, Sulbactam, Tazobactam) & Thế hệ mới (Avibactam, Relebactam, Vaborbactam...)",
        "action_type": "Hiệp đồng bảo vệ β-lactam",
        "mechanism_detail": "Bản thân BLI có hoạt tính kháng khuẩn rất yếu (trừ Sulbactam có hoạt tính trên Acinetobacter), nhưng gắn chặt không hồi phục hoặc bền vững vào trung tâm hoạt động của enzym β-lactamase, bảo vệ kháng sinh β-lactam phối hợp khỏi bị thủy phân.",
        "spectrum": "• BLI cổ điển (Acid clavulanic, Sulbactam, Tazobactam): Ức chế β-lactamase lớp A (Penicillinase, ESBL); KHÔNG ức chế AmpC và Carbapenemase.\n• Bảng 5 cập nhật Slide 2026 (tr. 71) — 8 cặp BL/BLI thế hệ mới:\n  1. Ceftazidime-avibactam: Diệt KPC, OXA-48, CRPA (KHÔNG MBL, KHÔNG CRAB).\n  2. Imipenem-cilastatin-relebactam: Diệt KPC, CRPA.\n  3. Meropenem-vaborbactam: Diệt KPC.\n  4. Ceftolozane-tazobactam: Chuyên biệt mạnh trên CRPA (P. aeruginosa kháng carbapenem không sinh MBL).\n  5. Aztreonam-avibactam: Diệt KPC, MBL (NDM/VIM/IMP), OXA-48.\n  6. Cefepime-zidebactam & 7. Cefepime-taniborbactam: Phổ siêu rộng phủ KPC, MBL, OXA-48, CRPA.\n  8. Sulbactam-durlobactam: Chuyên biệt trị CRAB (Acinetobacter baumannii kháng carbapenem)!",
        "special_features": "Điểm cập nhật ĐỘC QUYỀN của Slide 2026 trang 71 (không có trong Giáo trình 2021!). Rất quan trọng khi học cơ chế đối phó vi khuẩn đa kháng sinh carbapenemase.",
        "adverse_effects": "Tương tự β-lactam phối hợp; Acid clavulanic dễ gây tiêu chảy và viêm gan ứ mật nhẹ.",
        "distinction_points": "Phân biệt rõ: Sulbactam-durlobactam chuyên trị CRAB; Ceftolozane-tazobactam chuyên trị CRPA; Aztreonam-avibactam diệt được cả MBL (NDM); Ceftazidime-avibactam KHÔNG diệt được MBL!",
        "clinical_pearls": "Cặp phối hợp kinh điển: Amoxicillin + Acid clavulanic, Ampicillin + Sulbactam, Piperacillin + Tazobactam, Ticarcillin + Clavulanate.",
        "slide_vs_book_note": "Toàn bộ Bảng 5 gồm 8 cặp BL/BLI mới là nội dung mới hoàn toàn chỉ có ở Slide 2026 trang 71.",
        "source_ref": "Slide KS 2026 tr. 10, 71; Giáo trình tr. 55–56",
        "drugs": [
            ("Acid clavulanic (phối hợp Amoxicillin / Ticarcillin)", "BLI cổ điển", "Uống / Tiêm", 1, "Ức chế β-lactamase lớp A (Penicillinase, ESBL); không ức chế AmpC/Carbapenemase", "Bảo vệ Amoxicillin/Ticarcillin không bị thủy phân vòng β-lactam", "Tiêu chảy, viêm gan ứ mật", "Slide 10; Sách tr. 55"),
            ("Sulbactam (phối hợp Ampicillin / Cefoperazon / Durlobactam)", "BLI cổ điển & phối hợp mới", "Tiêm", 1, "Ức chế β-lactamase lớp A; có hoạt tính nội tại trên Acinetobacter baumannii", "Sulbactam-durlobactam (Slide 71) chuyên trị CRAB", "Tiêu chảy, đau chỗ tiêm", "Slide 10, 71"),
            ("Tazobactam (phối hợp Piperacillin / Ceftolozane)", "BLI cổ điển", "Tiêm", 1, "Ức chế β-lactamase lớp A; Ceftolozane-tazobactam mạnh trên CRPA", "Piperacillin-tazobactam là trụ cột điều trị nhiễm khuẩn bệnh viện", "Tiêu chảy, dị ứng", "Slide 71"),
            ("Ceftazidime-avibactam", "BL/BLI thế hệ mới (Slide 71)", "Tiêm", 1, "Diệt CPE-KPC, CPE-OXA-48, CRPA; KHÔNG diệt MBL (NDM) và CRAB", "Avibactam là chất ức chế không có vòng β-lactam (DBO)", "Tiêu chảy, buồn nôn", "Slide KS 2026 tr. 71"),
            ("Aztreonam-avibactam", "BL/BLI thế hệ mới (Slide 71)", "Tiêm", 1, "Diệt CPE-KPC, CPE-MBL (NDM/VIM/IMP) và CPE-OXA-48", "Phối hợp vàng đối phó vi khuẩn sinh Metallo-β-lactamase (NDM-1)", "Tăng men gan, tiêu chảy", "Slide KS 2026 tr. 71"),
            ("Meropenem-vaborbactam", "BL/BLI thế hệ mới (Slide 71)", "Tiêm", 0, "Chuyên biệt mạnh trên CPE-KPC", "Vaborbactam dẫn xuất acid boronic ức chế mạnh KPC", "Đau đầu, viêm tĩnh mạch", "Slide KS 2026 tr. 71"),
            ("Imipenem-cilastatin-relebactam", "BL/BLI thế hệ mới (Slide 71)", "Tiêm", 0, "Diệt CPE-KPC và CRPA", "Relebactam bảo vệ Imipenem khỏi KPC và AmpC của Pseudomonas", "Buồn nôn, tiêu chảy", "Slide KS 2026 tr. 71"),
        ]
    },
    {
        "code": "glycopeptide",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "Glycopeptide & Lipoglycopeptide",
        "subgroup_name": "Vancomycin, Teicoplanin & Telavancin, Dalbavancin, Oritavancin",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Phân tử khối rất lớn, gắn trực tiếp vào đầu tận D-Ala-D-Ala của chuỗi pentapeptide tiền chất peptidoglycan → cản trở không gian ngăn phản ứng nối chéo transpeptidation (Teicoplanin có thêm đuôi lipid neo màng chặn cả transglycosylation). Lipoglycopeptide tác động kép: vừa ức chế vách vừa khử cực màng.",
        "spectrum": "CHỈ tác dụng trên VI KHUẨN GRAM DƯƠNG: Staphylococcus (gồm MRSA, S. epidermidis), Streptococcus, Enterococcus, Bacillus, Corynebacterium, Actinomyces, Clostridium (Vancomycin uống trị viêm đại tràng do C. difficile). KHÔNG tác dụng trên trực khuẩn Gram âm (phân tử quá lớn không qua được porin) và Mycobacteria.",
        "special_features": "• Vancomycin là thuốc hàng đầu trị MRSA toàn thân (hiện cảnh báo xuất hiện VISA, VRSA và VRE do đổi D-Ala-D-Ala → D-Ala-D-Lactate!).\n• Teicoplanin t1/2 dài → tiêm 1 lần/ngày.\n• Lipoglycopeptide (Giáo trình tr. 51): Telavancin (t1/2 7–9h), Dalbavancin (t1/2 cực dài 8,5 ngày → truyền 1 lần/tuần!), Oritavancin — hiệu quả trên MRSA, VISA, VRSA, cả chủng kháng Linezolid & Daptomycin!",
        "adverse_effects": "Vancomycin: Hội chứng người đỏ (Red Man Syndrome — phản ứng giả dị ứng giải phóng histamin khi truyền nhanh), viêm tĩnh mạch huyết khối, ĐỘC TAI (điếc thần kinh) và ĐỘC THẬN (tăng vọt khi phối hợp Aminoglycoside!), sốt, giảm tiểu cầu. Teicoplanin: ban da, giảm bạch cầu trung tính, độc tai và thận.",
        "distinction_points": "So sánh cơ chế (Slide 75): β-lactam gắn ENZYM PBP (transpeptidase), còn Vancomycin/Glycopeptide gắn CƠ CHẤT D-Ala-D-Ala! Kháng Vancomycin (VRE) đổi D-Ala-D-Ala → D-Ala-D-Lac.",
        "clinical_pearls": "Phối hợp Vancomycin + Gentamicin tạo hiệp đồng trên cầu khuẩn Gram dương (nồng độ Gentamicin nội bào tăng 186% — Câu hỏi Đề Y23!), nhưng cần theo dõi sát độc tính thận và tai.",
        "slide_vs_book_note": "Slide 2026 tr. 17–19, 75 nhấn mạnh Vancomycin & Teicoplanin; Giáo trình tr. 51 bổ sung nhóm Lipoglycopeptide (Telavancin, Dalbavancin, Oritavancin).",
        "source_ref": "Slide KS 2026 tr. 17–19, 75; Giáo trình tr. 34, 49, 51; Simson tr. 1",
        "drugs": [
            ("Vancomycin", "Glycopeptide cổ điển", "Tiêm IV (Uống chỉ trị C. difficile)", 1, "CHỈ Gram dương (đầu tay trị MRSA, S. epidermidis, C. difficile đường uống); KHÔNG trị Gr-", "Gắn đầu D-Ala-D-Ala; phối hợp Gentamicin làm tăng nồng độ Gentamicin trong TB vi khuẩn 186%", "Hội chứng người đỏ (Red Man), độc tai (điếc), độc thận, viêm tĩnh mạch", "Slide 18, 75; Sách tr. 49"),
            ("Teicoplanin", "Glycopeptide cổ điển", "Tiêm (1 lần/ngày)", 1, "Tương tự Vancomycin (CHỈ Gram dương gồm MRSA)", "Đuôi lipid neo màng chặn cả transpeptidation & transglycosylation; t1/2 dài tiêm 1 lần/ngày", "Ban da, giảm bạch cầu trung tính, độc tai và thận", "Slide 19; Sách tr. 49"),
            ("Telavancin", "Lipoglycopeptide thế hệ mới", "Tiêm IV", 0, "MRSA, VISA, VRSA & Gr+ kháng Linezolid/Daptomycin", "Tác động kép (vách + khử cực màng); t1/2 = 7–9 giờ, thải qua thận", "Xáo trộn vị giác, buồn nôn, suy thận có hồi phục", "Giáo trình tr. 51"),
            ("Dalbavancin", "Lipoglycopeptide thế hệ mới", "Tiêm IV (1 lần/tuần)", 0, "MRSA, VISA, VRSA", "t1/2 CỰC DÀI = 8,5 ngày → chỉ cần truyền 1 lần/tuần!", "Buồn nôn, tiêu chảy, suy thận hồi phục", "Giáo trình tr. 51"),
            ("Oritavancin", "Lipoglycopeptide thế hệ mới", "Tiêm IV", 0, "MRSA, VISA, VRSA & VRE", "Tác động kép ức chế vách và khử cực màng (chấp thuận Mỹ 2014)", "Buồn nôn, đau đầu, viêm tĩnh mạch", "Giáo trình tr. 51"),
        ]
    },
    {
        "code": "other_cellwall",
        "target_mechanism": "vach",
        "target_label": "1. Ức chế tổng hợp vách tế bào (Peptidoglycan)",
        "group_name": "Kháng sinh ức chế vách khác (Fosfomycin, Bacitracin, Cycloserine)",
        "subgroup_name": "Ức chế giai đoạn sớm tổng hợp tiền chất peptidoglycan",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "• Fosfomycin: Vào TB qua kênh GlpT & UhpT → ức chế không hồi phục enzym MurA (enolpyruvate transferase) ngăn tạo NAM ngay từ bước đầu tiên trong bào tương.\n• Bacitracin: Ức chế giai đoạn đầu tổng hợp peptidoglycan (khử phosphoryl bactoprenol vận chuyển tiền chất qua màng).\n• Cycloserine: Cạnh tranh D-Alanine ngăn tạo cầu nối D-Ala-D-Ala.",
        "spectrum": "• Fosfomycin: Phổ rộng cả Gram dương lẫn Gram âm — đặc biệt hiệu quả cao trong NHIỄM KHUẨN ĐƯỜNG TIẾT NIỆU (liều duy nhất).\n• Bacitracin & Tyrothricin: CHỈ tác dụng Gram dương.\n• Cycloserine: Dùng dự phòng/phối hợp lao đa kháng.",
        "special_features": "Bacitracin và Tyrothricin RẤT ĐỘC với thận nếu dùng toàn thân → CHỈ sử dụng tại chỗ (thuốc mỡ bôi da, mắt).",
        "adverse_effects": "Fosfomycin: Rối loạn tiêu hóa (tiêu chảy, đau bụng, buồn nôn), tăng men gan, phát ban, giảm tiểu cầu. Bacitracin toàn thân: cực độc thận (chỉ bôi ngoài). Cycloserine: độc thần kinh trung ương.",
        "distinction_points": "LƯU Ý MÂU THUẪN GIÁO TRÌNH: Slide 2026 (tr. 7, 21) & Giáo trình tr. 33 xếp Bacitracin vào ức chế VÁCH TẾ BÀO; nhưng Giáo trình tr. 49 mục 3.8.2 viết gộp theo Polypeptide là tác động màng bào tương. Chuẩn cơ chế sinh hóa là ức chế tổng hợp vách!",
        "clinical_pearls": "Fosfomycin liều uống duy nhất là lựa chọn nổi tiếng trị viêm bàng quang cấp không biến chứng (E. coli).",
        "slide_vs_book_note": "Fosfomycin được trình bày rất chi tiết cơ chế kênh GlpT/UhpT và enzym MurA ở Slide 2026 trang 20.",
        "source_ref": "Slide KS 2026 tr. 7, 20–21; Giáo trình tr. 33, 49",
        "drugs": [
            ("Fosfomycin", "Dẫn xuất acid phosphonic", "Uống (liều duy nhất) / Tiêm", 1, "Cả Gram dương và Gram âm; đặc biệt hiệu quả nhiễm khuẩn đường tiết niệu", "Vào TB qua GlpT & UhpT, ức chế không hồi phục MurA ngăn tạo NAM", "Tiêu chảy, buồn nôn, tăng men gan, giảm tiểu cầu", "Slide 20"),
            ("Bacitracin", "Polypeptide ức chế vách", "Tại chỗ (bôi da/mắt)", 0, "CHỈ Gram dương", "Rất độc toàn thân → chỉ dùng tại chỗ; lưu ý mâu thuẫn sách tr. 33 vs tr. 49", "Độc thận nặng nếu dùng toàn thân", "Slide 7; Sách tr. 33, 49"),
            ("Cycloserine", "Tương tự D-Alanine", "Uống", 0, "Trực khuẩn lao đa kháng (hàng 2) & một số VK", "Cạnh tranh tổng hợp D-Ala-D-Ala trong bào tương", "Độc thần kinh trung ương (co giật, rối loạn tâm thần)", "Slide 7; Sách tr. 33"),
        ]
    },

    # ========== NHÓM 2: TÁC ĐỘNG LÊN MÀNG TẾ BÀO CHẤT ==========
    {
        "code": "polypeptide_polymyxin",
        "target_mechanism": "mang",
        "target_label": "2. Tác động lên màng tế bào chất",
        "group_name": "Polypeptide — Polymyxin B & Colistin (Polymyxin E)",
        "subgroup_name": "Peptide vòng giống chất tẩy rửa — Vũ khí cuối cho Gr- đa kháng",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Cấu trúc peptide vòng giống chất tẩy rửa (detergent-like) có cả đầu ái nước và ái lipid → gắn trực tiếp vào LPS màng ngoài vi khuẩn Gram âm và làm tổn thương chọn lọc màng chứa phosphatidylethanolamine → phá vỡ cấu trúc màng ngoài & màng bào tương, gây rò rỉ nội bào và chết tế bào.",
        "spectrum": "CHỦ YẾU TRÊN TRỰC KHUẨN GRAM ÂM HIẾU KHÍ: E. coli, Klebsiella, Enterobacter, Salmonella, Shigella, đặc biệt là VŨ KHÍ CUỐI CÙNG cứu cánh cho P. aeruginosa và Acinetobacter baumannii đa kháng (kể cả chủng sinh carbapenemase NDM-1!). ĐỀ KHÁNG TỰ NHIÊN: Vi khuẩn Gram dương, cầu khuẩn Gram âm và Mycobacteria ĐỀU KHÁNG!",
        "special_features": "Khó hấp thu đường tiêu hóa, hấp thu nhanh đường tiêm, KHÔNG thấm vào dịch não tủy và khớp xương. Hiệp đồng khi phối hợp với Trimethoprim (Simson tr. 3).",
        "adverse_effects": "ĐỘC TÍNH RẤT CAO (giới hạn sử dụng lâm sàng): (1) RẤT ĐỘC THẬN; (2) Độc thần kinh – cơ (ức chế dẫn truyền thần kinh cơ gây yếu cơ, NGỪNG THỞ, dị cảm, chóng mặt, nói lắp); quá mẫn khi dùng tại chỗ.",
        "distinction_points": "Polymyxin/Colistin CHỈ diệt trực khuẩn Gram âm (gắn LPS) ↔ ngược hoàn toàn với Daptomycin CHỈ diệt Gram dương!",
        "clinical_pearls": "Cứu cánh cuối cùng trong sách cho trực khuẩn Gram âm toàn kháng sinh NDM-1 (Giáo trình tr. 56).",
        "slide_vs_book_note": "Slide 2026 tr. 23–24 & Giáo trình tr. 34, 48–49 thống nhất cao về Polymyxin B & Colistin.",
        "source_ref": "Slide KS 2026 tr. 23–24; Giáo trình tr. 34, 48–49, 56; Simson tr. 3",
        "drugs": [
            ("Colistin (Polymyxin E)", "Polypeptide (Polymyxin)", "Tiêm / Khí dung", 1, "Trực khuẩn Gram âm hiếu khí đa kháng (P. aeruginosa, Acinetobacter, NDM-1); KHÔNG Gr+", "Vũ khí cuối cùng cho Gr- đa kháng; gắn LPS phá vỡ màng; không thấm TKTW", "Rất độc thận, phong bế thần kinh cơ (yếu cơ, ngừng thở), dị cảm", "Slide 23–24; Sách tr. 48–49, 56"),
            ("Polymyxin B", "Polypeptide (Polymyxin)", "Tiêm / Tại chỗ", 1, "Trực khuẩn Gram âm hiếu khí; Gram dương & Mycobacteria kháng tự nhiên", "Hỗn hợp Polymyxin B1 & B2; cơ chế chất tẩy rửa gắn LPS & phosphatidylethanolamine", "Rất độc thận, độc thần kinh cơ", "Slide 23–24; Sách tr. 48–49"),
            ("Tyrothricin", "Polypeptide dùng tại chỗ", "Tại chỗ", 0, "Gram dương", "Cực độc toàn thân (gây tan máu) → chỉ dùng bôi/súc tại chỗ", "Độc toàn thân nặng", "Giáo trình tr. 49; Simson tr. 3"),
        ]
    },
    {
        "code": "lipopeptide_daptomycin",
        "target_mechanism": "mang",
        "target_label": "2. Tác động lên màng tế bào chất",
        "group_name": "Lipopeptide — Daptomycin",
        "subgroup_name": "Khử cực màng phụ thuộc Ca²⁺ — Chống MRSA/VRE",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "3 bước phụ thuộc Ca²⁺ (Slide 25): (1) Tạo phức với ion Ca²⁺ gắn chèn vào màng bào tương vi khuẩn Gram dương; (2) Các phân tử tụ tập (oligomerization) tạo lỗ xuyên màng; (3) Gây thoát ồ ạt ion K⁺ ra ngoài → KHỬ CỰC ĐIỆN THẾ MÀNG → diệt khuẩn nhanh.",
        "spectrum": "CHỈ tác dụng trên VI KHUẨN GRAM DƯƠNG (hiếu khí & kỵ khí): Staphylococcus, Streptococcus, Enterococcus, Corynebacterium, Peptostreptococcus, Clostridium perfringens. Hiệu quả mạnh trên chủng đa kháng gồm MRSA, VRE, VRSA!",
        "special_features": "Tiêm IV 1 lần/ngày; hiệp đồng với Gentamicin. CHỐNG CHỈ ĐỊNH TUYỆT ĐỐI TRỊ VIÊM PHỔI vì bị chất hoạt diện (SURFACTANT) ở phổi gắn chặt và bất hoạt!",
        "adverse_effects": "TIÊU CƠ VÂN / Bệnh lý thần kinh cơ (myopathy) → BẮT BUỘC theo dõi men CPK (creatine phosphokinase) hàng tuần và ngưng thuốc nếu CPK tăng ≥ 5 lần giới hạn bình thường!",
        "distinction_points": "CÂU HỎI THI CỰC KINH ĐIỂN (Đề Y20 Câu 26 & Câu 12 Sách tr. 66): Thuốc KHÔNG hiệu quả trong điều trị viêm phổi do S. aureus → chọn ngay DAPTOMYCIN (vì bị surfactant phổi bất hoạt)!",
        "clinical_pearls": "Chỉ định vàng: nhiễm khuẩn da & mô mềm phức tạp, nhiễm khuẩn huyết và viêm nội tâm mạc do MRSA/VRE (TUYỆT ĐỐI KHÔNG dùng cho viêm phổi!).",
        "slide_vs_book_note": "Slide 2026 tr. 25–26 vẽ rõ 3 bước khử cực màng phụ thuộc Ca²⁺; Giáo trình tr. 50 ghi thêm 'myopathy không hồi phục' và quy tắc ngưng thuốc khi CPK ≥ 5×.",
        "source_ref": "Slide KS 2026 tr. 25–26; Giáo trình tr. 34, 50; Simson tr. 3",
        "drugs": [
            ("Daptomycin", "Lipopeptide vòng (từ S. roseosporus)", "Tiêm IV (1 lần/ngày)", 1, "CHỈ Gram dương (gồm MRSA, VRE, VRSA); KHÔNG Gram âm", "Phụ thuộc Ca²⁺ gây thoát K⁺ khử cực màng; BỊ SURFACTANT PHỔI BẤT HOẠT → KHÔNG TRỊ VIÊM PHỔI!", "Tiêu cơ vân / bệnh cơ (theo dõi CPK hàng tuần, ngưng nếu ≥ 5×)", "Slide 25–26; Sách tr. 50"),
        ]
    },

    # ========== NHÓM 3: ỨC CHẾ TỔNG HỢP PROTEIN (RIBOSOME 70S) ==========
    {
        "code": "cyclin_tetracycline",
        "target_mechanism": "protein_30s",
        "target_label": "3A. Ức chế tổng hợp Protein — Tiểu đơn vị 30S",
        "group_name": "Cyclin (Tetracycline) & Glycylcycline (Tigecycline)",
        "subgroup_name": "Khung 4 vòng — Gắn 30S ngăn gắn aminoacyl-tRNA",
        "action_type": "Kìm khuẩn",
        "mechanism_detail": "Gắn thuận nghịch vào tiểu đơn vị 30S của ribosome 70S → NGĂN CHẶN aminoacyl-tRNA gắn vào vị trí A (Acceptor) trên phức hợp mRNA–ribosome → đình chỉ kéo dài chuỗi polypeptide.",
        "spectrum": "PHỔ RỘNG: cả Gram dương, Gram âm, kỵ khí và đặc biệt là nhóm VI KHUẨN KHÔNG ĐIỂN HÌNH / NỘI BÀO (Mycoplasma, Chlamydia, Rickettsia), xoắn khuẩn (Borrelia, Treponema), phẩy khuẩn tả (V. cholerae), mụn trứng cá (P. acnes). Riêng Tigecycline (Glycylcycline — tiêm IV) phủ cực rộng cả MRSA, VRE, Gr- đa kháng (trừ P. aeruginosa & Proteus).",
        "special_features": "Tạo phức CHELAT không tan với ion hóa trị 2/3 (Ca²⁺, Mg²⁺, Fe²⁺, Al³⁺ trong sữa, thuốc kháng acid) làm giảm hấp thu! Độ thanh thải thận giảm dần từ thế hệ cũ → mới (Slide 31): Oxytetracycline (90) > Tetracycline (65) > Demeclocycline (35) > Methacycline (31) > Doxycycline (16) > Minocycline (10 mL/phút — an toàn nhất ở suy thận!).",
        "adverse_effects": "• VÀNG RĂNG / ĐEN RĂNG, hư men răng vĩnh viễn và ức chế phát triển xương → CHỐNG CHỈ ĐỊNH phụ nữ có thai & trẻ em (< 8 tuổi)!\n• NHẠY CẢM VỚI ÁNH SÁNG (bỏng nắng khi điều trị mụn trứng cá — Câu 14 Đề Y25!).\n• Rối loạn tiêu hóa, viêm thực quản do thuốc (Doxycycline), bội nhiễm nấm/loạn khuẩn, độc gan thận (thuốc hết hạn gây hội chứng Fanconi), chóng mặt tiền đình (Minocycline).",
        "distinction_points": "So sánh 30S: Tetracycline KÌM KHUẨN (chặn vị trí A), phổ rất rộng gồm VK nội bào Mycoplasma/Chlamydia; còn Aminoglycoside DIỆT KHUẨN (đọc sai mã mRNA), KHÔNG tác dụng kỵ khí!",
        "clinical_pearls": "Cơ chế đề kháng chủ yếu với Tetracycline là BƠM ĐẨY (Efflux pump) và protein bảo vệ ribosome. Doxycycline & Minocycline thải ít qua thận nên ưu tiên nếu bệnh nhân suy thận.",
        "slide_vs_book_note": "Slide 2026 tr. 31 có bảng chi tiết độ thanh thải thận của 6 thuốc nhóm Cyclin; Giáo trình tr. 52 bổ sung chi tiết Tigecycline (Glycylcycline).",
        "source_ref": "Slide KS 2026 tr. 29–32, 74; Giáo trình tr. 35, 45–46, 52; Simson tr. 3",
        "drugs": [
            ("Tetracycline", "Cyclin Thế hệ 1", "Uống", 1, "Phổ rộng Gr+, Gr-, Mycoplasma, Chlamydia, Rickettsia, xoắn khuẩn", "Thanh thải thận 65 mL/phút; tạo phức chelat với sữa/Ca²⁺/Mg²⁺/Fe²⁺", "Vàng/đen răng, ức chế xương trẻ nhỏ & thai phụ, nhạy cảm ánh sáng", "Slide 29–32; Sách tr. 45–46"),
            ("Doxycycline", "Cyclin Thế hệ 2", "Uống / Tiêm", 1, "Phổ rộng gồm VK nội bào (Mycoplasma, Chlamydia, Rickettsia), mụn trứng cá, sốt rét", "t1/2 dài; thanh thải thận thấp (16 mL/phút) → ít cần chỉnh liều suy thận", "Nhạy cảm ánh sáng (rất hay gặp khi trị mụn), viêm thực quản, vàng răng trẻ em", "Slide 29–32; Sách tr. 46"),
            ("Minocycline", "Cyclin Thế hệ 2", "Uống / Tiêm", 1, "Một số VK kháng Tetracycline khác vẫn còn nhạy Minocycline", "Thanh thải thận THẤP NHẤT nhóm (10 mL/phút); thấm tốt vào mô & dịch tiết", "Độc tiền đình (chóng mặt), tăng sắc tố da, vàng răng", "Slide 29–32; Sách tr. 46"),
            ("Oxytetracycline", "Cyclin Thế hệ 1", "Uống / Tiêm", 0, "Phổ rộng tương tự Tetracycline", "Thanh thải thận CAO NHẤT nhóm (90 mL/phút)", "Vàng răng, rối loạn tiêu hóa", "Slide 31"),
            ("Tigecycline", "Glycylcycline (Thế hệ 3)", "Tiêm IV", 1, "Phổ SIÊU RỘNG: Gr+, Gr-, kỵ khí, MRSA, VRE (nhưng yếu trên P. aeruginosa)", "Chỉ dùng đường tiêm IV; vượt qua nhiều bơm đẩy kháng Tetracycline cổ điển", "Buồn nôn, nôn rất hay gặp, tăng nguy cơ tử vong trong NK huyết nặng", "Giáo trình tr. 52; Simson tr. 3"),
        ]
    },
    {
        "code": "aminoglycoside",
        "target_mechanism": "protein_30s",
        "target_label": "3A. Ức chế tổng hợp Protein — Tiểu đơn vị 30S",
        "group_name": "Aminoglycoside",
        "subgroup_name": "NHÓM ỨC CHẾ PROTEIN DUY NHẤT DIỆT KHUẨN MẠNH!",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Gắn KHÔNG THUẬN NGHỊCH vào tiểu đơn vị 30S của ribosome vi khuẩn gây 3 tác động đồng thời: (1) Cản trở phức hợp khởi đầu 30S–50S–mRNA; (2) Gây ĐỌC SAI MÃ mRNA (misreading) tạo protein sai lệch chèn làm hỏng màng; (3) Làm tan rã polysome thành monosome không hoạt động.",
        "spectrum": "MẠNH trên TRỰC KHUẨN GRAM ÂM HIẾU KHÍ (Enterobacteriaceae, P. aeruginosa [Tobramycin, Amikacin, Gentamicin]), một số tụ cầu khi phối hợp, trực khuẩn lao (Streptomycin). ĐỀ KHÁNG TỰ NHIÊN: VI KHUẨN KỴ KHÍ (vì Aminoglycoside cần vận chuyển chủ động phụ thuộc O₂ & lực đẩy proton để qua màng trong!).",
        "special_features": "• Không hấp thu qua đường uống (dùng đường tiêm, hoặc uống chỉ để diệt khuẩn tại lòng ruột như Neomycin).\n• KHÔNG thấm vào dịch não tủy!\n• Tác dụng HIỆP ĐỒNG kinh điển khi phối hợp β-lactam hoặc Vancomycin (phá vách giúp Aminoglycoside ồ ạt vào bào tương, tăng nồng độ nội bào 186%!).\n• Điểm riêng từng thuốc: Tobramycin mạnh trên P. aeruginosa; Gentamicin mạnh trên Serratia; Amikacin & Netilmicin bền nhất với enzym biến đổi thuốc nên phổ rộng nhất!",
        "adverse_effects": "BỘ BA ĐỘC TÍNH KINH ĐIỂN: (1) ĐỘC TAI (ốc tai gây điếc không hồi phục [Amikacin, Kanamycin, Neomycin] & tiền đình gây chóng mặt mất thăng bằng [Streptomycin, Gentamicin]); (2) ĐỘC THẬN (hoại tử ống thận, tăng nặng khi dùng chung Vancomycin); (3) PHONG BẾ THẦN KINH – CƠ (yếu cơ, ngừng thở ở bệnh nhân nhược cơ).",
        "distinction_points": "4 BẪY THI QUAN TRỌNG: (1) Aminoglycoside là kháng sinh ức chế protein nhưng là DIỆT KHUẨN (trái với các nhóm ức chế protein khác là kìm khuẩn!); (2) KHÔNG có tác dụng trên kỵ khí vì vận chuyển cần O₂; (3) KHÔNG thấm dịch não tủy; (4) Kháng thuốc chủ yếu nhờ 3 enzym biến đổi thuốc (N-acetyltransferase, O-adenyltransferase, O-phosphotransferase) & đột biến protein P12 trên 30S (kháng Streptomycin).",
        "clinical_pearls": "Hiệp đồng vàng: Ceftriaxone/Ampicillin/Vancomycin + Gentamicin. Tránh dùng chung Vancomycin hoặc thuốc lợi tiểu quai nếu suy thận vì cộng dồn độc tai và thận.",
        "slide_vs_book_note": "Slide 2026 tr. 33–36, 74 & Giáo trình tr. 35, 45, 56, 60 khớp hoàn toàn.",
        "source_ref": "Slide KS 2026 tr. 33–36, 74; Giáo trình tr. 35, 45, 56, 60; Simson tr. 3",
        "drugs": [
            ("Streptomycin", "Aminoglycoside", "Tiêm IM", 1, "Trực khuẩn lao (M. tuberculosis), dịch hạch (Y. pestis), phối hợp trị viêm nội tâm mạc", "Đột biến protein P12 trên 30S gây kháng nhanh; Waksman tìm ra 1944", "Độc tiền đình (chóng mặt) nặng hơn ốc tai, độc thận", "Slide 33–36; Sách tr. 45, 60"),
            ("Gentamicin", "Aminoglycoside", "Tiêm IV/IM", 1, "Trực khuẩn Gr- hiếu khí (rất mạnh trên Serratia), hiệp đồng β-lactam/Vancomycin trên Gr+", "Không diệt kỵ khí; không thấm TKTW; phối hợp Vancomycin tăng nồng độ nội bào 186%", "Độc thận, độc tai (tiền đình & ốc tai), phong bế thần kinh cơ", "Slide 33–36; Sách tr. 45"),
            ("Tobramycin", "Aminoglycoside", "Tiêm / Khí dung / Nhỏ mắt", 1, "Hoạt tính MẠNH trên Pseudomonas aeruginosa", "Tương tự Gentamicin nhưng trội hơn trên P. aeruginosa", "Độc thận, độc tai", "Slide 33–36; Sách tr. 45; Simson tr. 3"),
            ("Amikacin", "Aminoglycoside bán tổng hợp", "Tiêm IV/IM", 1, "Phổ RỘNG NHẤT nhóm trên trực khuẩn Gr- đa kháng & P. aeruginosa", "Bền vững nhất với các enzym biến đổi Aminoglycoside (ít bị kháng nhất)", "Độc ốc tai (điếc) cao, độc thận", "Slide 33–36; Sách tr. 45; Simson tr. 3"),
            ("Kanamycin", "Aminoglycoside", "Tiêm", 0, "Trực khuẩn Gr- nhạy cảm; KHÔNG tác dụng P. aeruginosa & Serratia", "Tỷ lệ đề kháng cao nên ít dùng toàn thân", "Độc ốc tai, độc thận", "Slide 33–36; Simson tr. 3"),
            ("Neomycin", "Aminoglycoside", "Uống (tại ruột) / Bôi ngoài", 0, "Diệt khuẩn đường ruột tại chỗ (chuẩn bị phẫu thuật đại tràng, hôn mê gan), bôi da/mắt", "QUÁ ĐỘC nếu tiêm toàn thân → chỉ dùng uống (không hấp thu) hoặc bôi ngoài", "Cực độc thận & tai nếu hấp thu toàn thân", "Slide 33–36; Sách tr. 45"),
            ("Netilmicin", "Aminoglycoside bán tổng hợp", "Tiêm", 0, "Phổ rộng trên Gr-, bền với nhiều enzym bất hoạt", "Tương tự Amikacin, ít độc tai hơn nhẹ", "Độc thận, độc tai", "Sách tr. 45; Simson tr. 3"),
        ]
    },
    {
        "code": "macrolide",
        "target_mechanism": "protein_50s",
        "target_label": "3B. Ức chế tổng hợp Protein — Tiểu đơn vị 50S",
        "group_name": "Macrolide & Ketolide (Telithromycin)",
        "subgroup_name": "Vòng lacton lớn (14–16 nguyên tử) — Gắn 23S rRNA của 50S",
        "action_type": "Kìm khuẩn",
        "mechanism_detail": "Gắn vào vị trí 23S rRNA trên tiểu đơn vị 50S của ribosome → phong bế đường hầm thoát polypeptide (exit tunnel) và ngăn cản sự chuyển vị (translocation) chuỗi peptide từ vị trí A sang vị trí P → ức chế kéo dài chuỗi protein.",
        "spectrum": "• Phổ tương tự Penicillin G trên cầu khuẩn Gram dương (thay thế số 1 khi bệnh nhân dị ứng Penicillin!).\n• LỰA CHỌN HÀNG ĐẦU cho VIÊM PHỔI CỘNG ĐỒNG & VI KHUẨN KHÔNG ĐIỂN HÌNH: Mycoplasma pneumoniae, Chlamydia, Legionella pneumophila, Bordetella pertussis (ho gà), Campylobacter jejuni, Corynebacterium diphtheriae.\n• Clarithromycin & Azithromycin mở rộng thêm H. influenzae, H. pylori (Clarithromycin), phức hợp Mycobacterium avium (MAC).",
        "special_features": "Azithromycin có t1/2 rất dài, tập trung nồng độ cao trong đại thực bào/mô (uống 1 lần/ngày trong 3–5 ngày). KHÔNG thấm tốt vào hệ TKTW! Đề kháng chủ yếu: bơm đẩy (Efflux pump) và methyl hóa 23S rRNA do gen erm → gây kháng chéo cả 3 nhóm MLSB (Macrolide – Lincosamide – Streptogramin B)!",
        "adverse_effects": "• Rối loạn tiêu hóa (đau bụng, buồn nôn, tiêu chảy — nặng nhất ở Erythromycin vì kích thích thụ thể motilin!).\n• Kéo dài khoảng QT trên điện tâm đồ (nguy cơ xoắn đỉnh).\n• Viêm gan ứ mật (Erythromycin estolate), điếc thoáng qua liều cao.\n• Ức chế enzym gan CYP450 mạnh (Erythromycin, Clarithromycin — Azithromycin ít tương tác CYP450 nhất!).",
        "distinction_points": "CÂU HỎI ĐỀ Y22 & Y24: (1) Vi khuẩn mang gen erm kháng kháng sinh nào? → Erythromycin / Macrolide (MLSB)! (2) Kháng Erythromycin nghĩ ngay cơ chế Bơm đẩy / Đổi đích 23S rRNA 50S! (3) Viêm phổi cộng đồng không điển hình do Mycoplasma ở trẻ 5 tuổi → chọn Macrolide (không chọn Tetracycline cho trẻ < 8 tuổi, không chọn β-lactam vì không có vách!).",
        "clinical_pearls": "KHÔNG phối hợp Macrolide với Clindamycin hoặc Chloramphenicol (cùng gắn 50S → ức chế cạnh tranh / đối kháng!).",
        "slide_vs_book_note": "ĐIỂM KHÁC BIỆT QUAN TRỌNG: Slide 2026 (tr. 39) ghi Macrolide KHÔNG tác dụng trên Mycobacterium fortuitum; ngược lại Giáo trình (tr. 48) ghi Clarithromycin & Azithromycin ức chế hầu hết M. chelonei và M. fortuitum!",
        "source_ref": "Slide KS 2026 tr. 37–40, 74; Giáo trình tr. 35, 47–48; Simson tr. 3",
        "drugs": [
            ("Erythromycin", "Macrolide 14 nguyên tử (thế hệ cũ)", "Uống / Tiêm", 1, "Cầu khuẩn Gr+, Mycoplasma, Chlamydia, Legionella, B. pertussis, C. jejuni", "Thay thế khi dị ứng Penicillin; chuyển hóa qua gan, ức chế mạnh CYP450; không thấm TKTW", "Rối loạn tiêu hóa nặng (kích thích motilin), viêm gan ứ mật, kéo dài QT", "Slide 37–40; Sách tr. 47–48"),
            ("Clarithromycin", "Macrolide thế hệ mới", "Uống", 1, "Mở rộng H. influenzae, H. pylori (phác đồ diệt HP), MAC; bền acid hơn Erythromycin", "Ít rối loạn tiêu hóa hơn Erythromycin; vẫn ức chế CYP450", "Vị kim loại, rối loạn tiêu hóa, kéo dài QT", "Slide 37–40; Sách tr. 48"),
            ("Azithromycin", "Macrolide (Azalide 15 nguyên tử)", "Uống / Tiêm (1 lần/ngày)", 1, "Viêm phổi cộng đồng, Chlamydia (liều duy nhất), H. influenzae, MAC, Salmonella", "t1/2 cực dài, ít tương tác CYP450 nhất nhóm, ít gây khó chịu dạ dày nhất", "Tiêu chảy nhẹ, kéo dài QT", "Slide 37–40; Sách tr. 48"),
            ("Spiramycin", "Macrolide 16 nguyên tử", "Uống", 0, "Nhiễm khuẩn răng miệng, Toxoplasma ở phụ nữ có thai", "An toàn cao cho thai phụ", "Rối loạn tiêu hóa nhẹ", "Slide 37; Sách tr. 47"),
            ("Dirithromycin / Roxithromycin", "Macrolide thế hệ mới", "Uống", 0, "Tương tự Erythromycin", "Bền acid, thời gian bán thải kéo dài", "Rối loạn tiêu hóa", "Slide 37; Simson tr. 3"),
            ("Telithromycin", "Ketolide (dẫn xuất Macrolide)", "Uống", 0, "Cầu khuẩn Gr+ kháng Macrolide, phế cầu, VK hô hấp không điển hình", "Vượt qua một số chủng kháng Macrolide cổ điển", "Độc gan nặng, rối loạn thị giác, nặng thêm nhược cơ", "Giáo trình tr. 48; Simson tr. 3"),
        ]
    },
    {
        "code": "lincosamide",
        "target_mechanism": "protein_50s",
        "target_label": "3B. Ức chế tổng hợp Protein — Tiểu đơn vị 50S",
        "group_name": "Lincosamide (Lincomycin & Clindamycin)",
        "subgroup_name": "Gắn 50S — Chuyên biệt Gram dương & Kỵ khí trên cơ hoành",
        "action_type": "Kìm khuẩn",
        "mechanism_detail": "Gắn vào vị trí trên tiểu đơn vị 50S ribosome (trùng/gần vị trí gắn của Macrolide & Chloramphenicol) → ức chế kéo dài chuỗi polypeptide và phản ứng chuyển vị.",
        "spectrum": "Chủ yếu trên VI KHUẨN GRAM DƯƠNG (Staphylococcus gồm một số CA-MRSA, Streptococcus) và VI KHUẨN KỴ KHÍ (đặc biệt kỵ khí trên cơ hoành như áp xe phổi, nhiễm khuẩn răng miệng, và Bacteroides). KHÔNG tác dụng trực khuẩn Gram âm hiếu khí và Enterococcus.",
        "special_features": "Bền với acid dịch vị (uống được), phân phối rất tốt vào mô và xương khớp, nhưng KHÔNG thấm qua hàng rào máu não (KHÔNG trị viêm màng não — Câu 12 Clicker KS!). Kháng chéo với Macrolide qua gen erm (kiểu hình MLSB).",
        "adverse_effects": "ADR KINH ĐIỂN SỐ 1: TIÊU CHẢY VÀ VIÊM ĐẠI TRÀNG GIẢ MẠC DO CLOSTRIDIOIDES DIFFICILE (tỷ lệ cao nhất trong các nhóm kháng sinh — hay hỏi thi nhất!). Ngoài ra có phát ban da, tăng men gan.",
        "distinction_points": "So sánh kỵ khí: Clindamycin mạnh kỵ khí TRÊN cơ hoành (phổi, răng miệng) + Gr+ nhưng KHÔNG thấm TKTW và rất hay gây viêm đại tràng giả mạc C. difficile; Metronidazole mạnh kỵ khí DƯỚI cơ hoành & C. difficile (KHÔNG diệt Gr+ hiếu khí!).",
        "clinical_pearls": "Clindamycin còn có khả năng ức chế tổng hợp ngoại độc tố của tụ cầu/liên cầu (dùng phối hợp trong hội chứng sốc độc tố TSS / viêm cân hoại tử).",
        "slide_vs_book_note": "Slide 2026 tr. 41–44 & Giáo trình tr. 35, 48 đều nhấn mạnh ADR viêm đại tràng giả mạc do C. difficile và không thấm vào TKTW.",
        "source_ref": "Slide KS 2026 tr. 41–44, 74; Giáo trình tr. 35, 48; Simson tr. 3",
        "drugs": [
            ("Clindamycin", "Lincosamide bán tổng hợp", "Uống / Tiêm / Bôi", 1, "Cầu khuẩn Gr+ (kể cả một số CA-MRSA) + kỵ khí (trên cơ hoành, áp xe phổi, mô mềm); KHÔNG Gr- hiếu khí", "Hấp thu tốt hơn và mạnh hơn Lincomycin; thấm xương rất tốt; KHÔNG thấm dịch não tủy", "VIÊM ĐẠI TRÀNG GIẢ MẠC DO C. DIFFICILE (kinh điển!), tiêu chảy, phát ban", "Slide 41–44; Sách tr. 48"),
            ("Lincomycin", "Lincosamide tự nhiên", "Uống / Tiêm", 1, "Chủ yếu cầu khuẩn Gr+; KHÔNG thấm dịch não tủy", "Không dùng trị viêm màng não (Câu 12 Clicker KS!); hấp thu đường uống kém hơn Clindamycin", "Tiêu chảy, viêm đại tràng giả mạc do C. difficile", "Slide 41–44; Sách tr. 48"),
        ]
    },
    {
        "code": "oxazolidinone",
        "target_mechanism": "protein_50s",
        "target_label": "3B. Ức chế tổng hợp Protein — Tiểu đơn vị 50S",
        "group_name": "Oxazolidinone (Linezolid & Tedizolid)",
        "subgroup_name": "Vị trí gắn độc nhất trên 50S — Cứu cánh MRSA & VRE",
        "action_type": "Kìm khuẩn",
        "mechanism_detail": "Gắn vào vị trí ĐỘC NHẤT trên 23S rRNA của tiểu đơn vị 50S → NGĂN HÌNH THÀNH PHỨC HỢP KHỞI ĐẦU 70S (chặn 50S ghép với phức hợp 30S–mRNA–fMet-tRNA) → do cơ chế gắn khác biệt nên KHÔNG có đề kháng chéo với các nhóm ức chế protein khác!",
        "spectrum": "CHỈ tác dụng trên VI KHUẨN GRAM DƯƠNG, đặc biệt là vũ khí mạnh trị các chủng đa kháng: MRSA, VRSA, VRE (cả E. faecium & E. faecalis kháng Vancomycin!), S. pneumoniae kháng thuốc, và có hoạt tính trên lao đa kháng.",
        "special_features": "Sinh khả dụng đường uống gần 100% (tương đương tiêm IV!), thấm mô phổi cực tốt → ưu thế vượt trội hơn Vancomycin trong viêm phổi bệnh viện do MRSA (và không bị surfactant bất hoạt như Daptomycin!).",
        "adverse_effects": "• ỨC CHẾ TỦY XƯƠNG → GIẢM TIỂU CẦU CÓ THỂ HỒI PHỤC (khi dùng > 2 tuần — ADR hay hỏi nhất trong Simson & Sách!).\n• HỘI CHỨNG SEROTONIN (vì ức chế nhẹ men MAO — tránh phối hợp thuốc chống trầm cảm SSRI!).\n• Bệnh thần kinh ngoại biên và viêm thần kinh thị giác (dùng kéo dài), nhiễm toan lactic.",
        "distinction_points": "Không bị đề kháng chéo với Macrolide/Clindamycin/Chloramphenicol vì chặn ngay bước tạo phức hợp khởi đầu 70S! Phân biệt độc tủy: Linezolid gây GIẢM TIỂU CẦU CÓ HỒI PHỤC ↔ Chloramphenicol gây SUY TỦY KHÔNG HỒI PHỤC!",
        "clinical_pearls": "Lựa chọn thay thế hàng đầu cho Vancomycin trong viêm phổi do MRSA hoặc nhiễm VRE.",
        "slide_vs_book_note": "Slide 2026 tr. 45–46, 74 & Giáo trình tr. 36, 51 nhất quán hoàn toàn.",
        "source_ref": "Slide KS 2026 tr. 45–46, 74; Giáo trình tr. 36, 51; Simson tr. 3",
        "drugs": [
            ("Linezolid", "Oxazolidinone", "Uống / Tiêm IV", 1, "CHỈ Gram dương đa kháng: MRSA, VRE (E. faecium & E. faecalis), phế cầu kháng thuốc", "Chặn phức hợp khởi đầu 70S → không kháng chéo; uống sinh khả dụng ~100%; thấm phổi & TKTW tốt", "Giảm tiểu cầu có hồi phục (ức chế tủy xương), hội chứng Serotonin (ức chế MAO), bệnh TK thị giác", "Slide 45–46, 74; Sách tr. 51"),
            ("Tedizolid", "Oxazolidinone thế hệ mới", "Uống / Tiêm", 0, "MRSA & cầu khuẩn Gr+ đa kháng", "Uống 1 lần/ngày, ít giảm tiểu cầu và ít tương tác MAO hơn Linezolid", "Buồn nôn, đau đầu, giảm tiểu cầu nhẹ", "Slide 45"),
        ]
    },
    {
        "code": "phenicol",
        "target_mechanism": "protein_50s",
        "target_label": "3B. Ức chế tổng hợp Protein — Tiểu đơn vị 50S",
        "group_name": "Phenicol (Chloramphenicol & Thiamphenicol)",
        "subgroup_name": "Ức chế peptidyl transferase trên 50S — Độc tính tủy xương kinh điển",
        "action_type": "Kìm khuẩn",
        "mechanism_detail": "Gắn thuận nghịch vào tiểu đơn vị 50S → ỨC CHẾ ENZYM PEPTIDYL TRANSFERASE → ngăn tạo liên kết peptide giữa các acid amin trên chuỗi đang kéo dài (Câu 8 Đề Y20: Peptidyl transferase thuộc tổng hợp protein, KHÔNG phải acid nucleic!).",
        "spectrum": "PHỔ RỘNG: Gram dương, Gram âm (Salmonella typhi thương hàn, H. influenzae, N. meningitidis), kỵ khí (B. fragilis), Rickettsia, Chlamydia, Mycoplasma. (Lưu ý: có thể diệt khuẩn với H. influenzae, N. meningitidis, S. pneumoniae).",
        "special_features": "THẤM CỰC TỐT VÀO HÀNG RÀO MÁU NÃO (dịch não tủy) và mọi mô. Cơ chế đề kháng chủ yếu: vi khuẩn tiết enzym Chloramphenicol acetyltransferase (CAT) mã hóa trên plasmid! Vì độc tính tủy xương quá nặng nên hiện rất hạn chế sử dụng toàn thân.",
        "adverse_effects": "2 ADR CỰC KINH ĐIỂN BẮT BUỘC THUỘC THI:\n1. SUY TỦY XƯƠNG KHÔNG HỒI PHỤC / Thiếu máu bất sản (aplastic anemia — không phụ thuộc liều, tỷ lệ tử vong rất cao!) và ức chế tủy phụ thuộc liều.\n2. HỘI CHỨNG XÁM Ở TRẺ SƠ SINH (Gray Baby Syndrome — do gan sơ sinh thiếu men glucuronyl transferase không liên hợp thải thuốc được → nôn, xanh xám, hạ thân nhiệt, trụy mạch, tử vong!).",
        "distinction_points": "Chloramphenicol = ức chế peptidyl transferase (50S) + SUY TỦY KHÔNG HỒI PHỤC + HỘI CHỨNG XÁM SƠ SINH + kháng thuốc do enzym CAT (plasmid).",
        "clinical_pearls": "Tránh dùng cho trẻ sơ sinh và bệnh nhân suy giảm miễn dịch (Câu 10 Clicker KS!).",
        "slide_vs_book_note": "Slide 2026 tr. 47–48, 74 & Giáo trình tr. 35, 46–47, 56 nhấn mạnh peptidyl transferase, CAT, suy tủy không hồi phục và Gray Baby Syndrome.",
        "source_ref": "Slide KS 2026 tr. 47–48, 74; Giáo trình tr. 35, 46–47, 56; Simson tr. 3",
        "drugs": [
            ("Chloramphenicol", "Phenicol", "Uống / Tiêm / Nhỏ mắt", 1, "Phổ rộng Gr+, Gr- (S. typhi, H. influenzae), kỵ khí, Rickettsia", "Ức chế peptidyl transferase (50S); thấm TKTW cực tốt; bị bất hoạt bởi enzym CAT (plasmid)", "SUY TỦY KHÔNG HỒI PHỤC (thiếu máu bất sản), HỘI CHỨNG XÁM ở trẻ sơ sinh (Gray Baby)", "Slide 47–48; Sách tr. 46–47"),
            ("Thiamphenicol", "Phenicol (dẫn xuất)", "Uống / Tiêm", 0, "Tương tự Chloramphenicol nhưng hoạt tính yếu hơn nhẹ", "Ít gây thiếu máu bất sản không hồi phục hơn Chloramphenicol nhưng vẫn gây ức chế tủy phụ thuộc liều", "Ức chế tạo máu phụ thuộc liều", "Sách tr. 47; Simson tr. 3"),
        ]
    },
    {
        "code": "streptogramin",
        "target_mechanism": "protein_50s",
        "target_label": "3B. Ức chế tổng hợp Protein — Tiểu đơn vị 50S",
        "group_name": "Streptogramin (Quinupristin – Dalfopristin)",
        "subgroup_name": "Phối hợp 30:70 hiệp đồng diệt khuẩn trên 50S",
        "action_type": "Diệt khuẩn (khi phối hợp)",
        "mechanism_detail": "Phối hợp tỷ lệ 30:70 của Quinupristin (Streptogramin B) và Dalfopristin (Streptogramin A) cùng gắn 2 vị trí liền kề trên 50S: Dalfopristin làm biến đổi cấu hình 50S giúp tăng ái lực gắn của Quinupristin lên 100 lần → hiệp đồng chặn đường thoát peptide và gây tác dụng diệt khuẩn.",
        "spectrum": "CHỦ YẾU GRAM DƯƠNG ĐA KHÁNG: MRSA và VRE chủng Enterococcus faecium. BẪY THI: KHÔNG có tác dụng trên Enterococcus faecalis (kháng tự nhiên) và KHÔNG tác dụng Gram âm!",
        "special_features": "Dùng đường tiêm truyền tĩnh mạch trung tâm. Vi khuẩn đề kháng bằng enzym acetyltransferase (bất hoạt Dalfopristin) hoặc gen erm (MLSB).",
        "adverse_effects": "Đau cơ – đau khớp nặng (myalgia/arthralgia), viêm tĩnh mạch tại chỗ truyền, tăng bilirubin máu, ức chế CYP3A4.",
        "distinction_points": "Phân biệt điều trị VRE: Linezolid & Daptomycin diệt được CẢ E. faecium và E. faecalis; còn Quinupristin-Dalfopristin CHỈ diệt E. faecium, KHÔNG diệt E. faecalis!",
        "clinical_pearls": "Thuốc dự trữ chuyên trị VRE (E. faecium) và nhiễm khuẩn da nặng do tụ cầu/liên cầu đa kháng.",
        "slide_vs_book_note": "Có đầy đủ trong Slide 2026 tr. 49, 74 và Giáo trình tr. 35, 51, 56.",
        "source_ref": "Slide KS 2026 tr. 49, 74; Giáo trình tr. 35, 51, 56; Simson tr. 3",
        "drugs": [
            ("Quinupristin / Dalfopristin", "Streptogramin (30% B + 70% A)", "Tiêm truyền IV", 1, "MRSA & VRE (E. faecium); KHÔNG tác dụng E. faecalis & Gr-", "2 thành phần hiệp đồng gắn 50S tăng ái lực 100 lần; đề kháng qua acetyltransferase & gen erm", "Đau cơ, đau khớp nặng, viêm tĩnh mạch, ức chế CYP3A4", "Slide 49; Sách tr. 51"),
        ]
    },

    # ========== NHÓM 4: ỨC CHẾ TỔNG HỢP ACID NUCLEIC ==========
    {
        "code": "quinolone",
        "target_mechanism": "acid_nucleic",
        "target_label": "4. Ức chế tổng hợp Acid Nucleic (DNA / RNA)",
        "group_name": "Quinolone & Fluoroquinolone (4 Thế hệ)",
        "subgroup_name": "Ức chế DNA Gyrase (Topoisomerase II) & Topoisomerase IV",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Ức chế 2 enzym thiết yếu tháo xoắn và tách mạch DNA trong quá trình sao chép: (1) DNA GYRASE (Topoisomerase II) — đích chính ở vi khuẩn GRAM ÂM; (2) TOPOISOMERASE IV — đích chính ở vi khuẩn GRAM DƯƠNG → làm đứt gãy chuỗi DNA kép và diệt khuẩn nhanh.",
        "spectrum": "• Thế hệ 1 (Acid nalidixic, Cinoxacin, Acid oxolinic): Không chứa flo; hoạt tính trung bình trên trực khuẩn Gr- đường ruột (Enterobacteriaceae), chỉ dùng NK đường tiết niệu không biến chứng & tiêu chảy.\n• Thế hệ 2 (Norfloxacin, Ofloxacin, Lomefloxacin, Enoxacin, Ciprofloxacin): Chứa nguyên tử Flo; mở rộng mạnh trên Gr- — đặc biệt CIPROFLOXACIN mạnh nhất đường uống trên Pseudomonas aeruginosa! (yếu trên phế cầu Gr+).\n• Thế hệ 3 — Fluoroquinolone hô hấp (Levofloxacin, Sparfloxacin, Gatifloxacin*, Moxifloxacin*): Mở rộng mạnh sang cầu khuẩn Gr+ (S. pneumoniae) và VK hô hấp không điển hình (Mycoplasma, Chlamydia, Legionella).\n• Thế hệ 4 (Trovafloxacin — và theo Giáo trình tr. 50 gồm cả Gatifloxacin & Moxifloxacin): Mở rộng thêm VI KHUẨN KỴ KHÍ (B. fragilis) + Gr+ + Gr-.",
        "special_features": "Hấp thu đường uống rất tốt (tạo phức chelat với ion kim loại Ca²⁺, Mg²⁺, Fe²⁺, Al³⁺ làm giảm hấp thu). Cơ chế đề kháng quan trọng nhất: ĐỘT BIẾN ENZYM ĐÍCH DNA gyrase (gyrA) & Topoisomerase IV (parC) (Câu 15 Tự lượng giá Sách tr. 67!), kèm giảm porin và bơm đẩy Efflux pump.",
        "adverse_effects": "• TỔN THƯƠNG SỤN TIẾP HỢP XƯƠNG → CHỐNG CHỈ ĐỊNH TRẺ EM (< 15–18 tuổi) VÀ PHỤ NỮ CÓ THAI / CHO CON BÚ!\n• VIÊM GÂN & ĐỨT GÂN ACHILLES (tăng nguy cơ ở người cao tuổi & dùng corticoid).\n• Kéo dài khoảng QT trên ECG, nhạy cảm ánh sáng, độc thần kinh trung ương (đau đầu, chóng mặt, hạ ngưỡng co giật), rối loạn đường huyết (Gatifloxacin), độc gan nặng (Trovafloxacin).",
        "distinction_points": "BẪY PHÂN LOẠI SLIDE 2026 vs GIÁO TRÌNH: Slide 2026 (tr. 53–54 theo BYT 2015) xếp Gatifloxacin & Moxifloxacin vào THẾ HỆ 3 (TH4 chỉ có Trovafloxacin); còn Giáo trình (tr. 50) xếp Gatifloxacin & Moxifloxacin vào THẾ HỆ 4! Ngoài ra, Ciprofloxacin là Quinolone mạnh nhất trên P. aeruginosa nhưng KHÔNG phải Quinolone hô hấp mạnh trên phế cầu (đó là Levofloxacin/Moxifloxacin).",
        "clinical_pearls": "Cơ chế đổi đích của Quinolone KHÔNG nằm trên ribosome mà nằm trên DNA gyrase & Topoisomerase IV (rất hay ra trắc nghiệm!).",
        "slide_vs_book_note": "Slide 2026 tr. 53–54 (BYT 2015): TH3 gồm Levofloxacin, Gatifloxacin, Moxifloxacin; TH4 chỉ Trovafloxacin. Giáo trình tr. 50: TH4 gồm Trovafloxacin, Gatifloxacin, Moxifloxacin.",
        "source_ref": "Slide KS 2026 tr. 52–55; Giáo trình tr. 36, 49–50, 59, 67; Simson tr. 3–4",
        "drugs": [
            ("Acid nalidixic", "Quinolone Thế hệ 1 (không Flo)", "Uống", 1, "Trực khuẩn Gr- đường ruột (Enterobacteriaceae); KHÔNG trị Pseudomonas & Gr+", "Chỉ tập trung đường tiết niệu (NK tiểu không biến chứng, tiêu chảy)", "Rối loạn tiêu hóa, nhạy cảm ánh sáng, độc TKTW", "Slide 53; Sách tr. 49"),
            ("Norfloxacin", "Fluoroquinolone Thế hệ 2 (loại 1)", "Uống", 0, "Trực khuẩn Gr- đường tiết niệu, tiêu hóa", "Cấu trúc có Flo; nồng độ huyết thanh thấp nên chủ yếu trị NK tiểu/ruột", "Tổn thương sụn khớp trẻ em, viêm gân", "Slide 53; Simson tr. 4"),
            ("Ofloxacin", "Fluoroquinolone Thế hệ 2", "Uống / Tiêm / Nhỏ mắt", 0, "Gr- & một số Gr+, Chlamydia", "Đồng phân racemic của Levofloxacin", "Tổn thương sụn khớp, kéo dài QT, nhạy cảm ánh sáng", "Slide 53; Sách tr. 50"),
            ("Ciprofloxacin", "Fluoroquinolone Thế hệ 2 (loại 2 — chống Pseudomonas)", "Uống / Tiêm", 1, "MẠNH NHẤT đường uống trên P. aeruginosa & trực khuẩn Gr-; yếu trên phế cầu Gr+", "Trị NK tiểu phức tạp, tiêu chảy du lịch, than (B. anthracis), P. aeruginosa", "Tổn thương sụn trẻ em, đứt gân Achilles, kéo dài QT, ức chế CYP450", "Slide 53–54; Sách tr. 50"),
            ("Levofloxacin", "Fluoroquinolone Thế hệ 3 (FQ hô hấp)", "Uống / Tiêm (1 lần/ngày)", 1, "Mở rộng mạnh trên phế cầu (S. pneumoniae), VK hô hấp không điển hình + Gr- (có P. aeruginosa)", "Đồng phân L-isomer của Ofloxacin; trụ cột viêm phổi cộng đồng", "Đứt gân Achilles, tổn thương sụn khớp, kéo dài QT", "Slide 53–54; Sách tr. 50"),
            ("Moxifloxacin", "Fluoroquinolone TH3 (Slide 2026) / TH4 (Sách)", "Uống / Tiêm (1 lần/ngày)", 1, "Mạnh trên Gr+ (phế cầu), VK không điển hình VÀ KỴ KHÍ (B. fragilis); KHÔNG dùng trị NK tiểu & yếu trên Pseudomonas", "Thải trừ chủ yếu qua gan (không đạt nồng độ cao trong nước tiểu); lưu ý khác biệt TH3 vs TH4 giữa Slide & Sách", "Kéo dài QT rõ, đứt gân, chống chỉ định trẻ em & thai phụ", "Slide 53–54; Sách tr. 50"),
            ("Gatifloxacin", "Fluoroquinolone TH3 (Slide 2026) / TH4 (Sách)", "Nhỏ mắt (toàn thân đã rút)", 0, "Phổ rộng Gr+, Gr-, kỵ khí", "Khác biệt phân loại TH3 (Slide) vs TH4 (Sách)", "Rối loạn đường huyết nặng (hạ/tăng đường huyết)", "Slide 53; Sách tr. 50"),
            ("Trovafloxacin", "Fluoroquinolone Thế hệ 4", "Hạn chế nghiêm ngặt", 0, "Phổ rất rộng gồm cả kỵ khí, Gr+, Gr-", "Thuốc duy nhất xếp TH4 trên Slide 2026 tr. 54", "Độc gan rất nặng", "Slide 54; Sách tr. 50"),
        ]
    },
    {
        "code": "nitroimidazole",
        "target_mechanism": "acid_nucleic",
        "target_label": "4. Ức chế tổng hợp Acid Nucleic (DNA / RNA)",
        "group_name": "5-Nitro-Imidazole (Metronidazole & Tinidazole)",
        "subgroup_name": "Chuyên trị vi khuẩn KỴ KHÍ TUYỆT ĐỐI & Đơn bào",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Thuốc khuếch tán vào tế bào; chỉ trong môi trường KỴ KHÍ có protein vận chuyển điện tử đặc biệt (ferredoxin), nhóm nitro (-NO₂) mới bị khử tạo thành CÁC GỐC TỰ DO ĐỘC HẠI làm đứt gãy chuỗi xoắn DNA và ngăn tổng hợp acid nucleic → giết chết vi khuẩn kỵ khí và đơn bào.",
        "spectrum": "• VI KHUẨN KỴ KHÍ BẮT BUỘC: Bacteroides fragilis (dưới cơ hoành), Clostridium (gồm C. difficile gây viêm đại tràng giả mạc, C. tetani), Gardnerella vaginalis, kỵ khí vùng miệng (Câu 9 Đề Y25!) và vi hiếu khí Helicobacter pylori.\n• ĐƠN BÀO (ký sinh trùng): Trichomonas vaginalis, Giardia lamblia, Entamoeba histolytica (amip).\n• KHÔNG có tác dụng trên vi khuẩn hiếu khí!",
        "special_features": "Thấm cực tốt vào mọi mô kể cả áp xe não và dịch não tủy! Uống hấp thu gần hoàn toàn.",
        "adverse_effects": "• HIỆU ỨNG GIỐNG DISULFIRAM KHI UỐNG RƯỢU (đỏ bừng mặt, nôn mửa dữ dội, nhức đầu, tụt huyết áp — tuyệt đối kiêng rượu khi dùng thuốc!).\n• Vị kim loại khó chịu trong miệng, buồn nôn, nước tiểu sẫm màu nâu đỏ, bệnh thần kinh ngoại biên (dùng kéo dài).",
        "distinction_points": "BẪY ĐÍNH CHÍNH SLIDE 57: Trên Slide 2026 tr. 57 có lỗi gõ chữ 'chlamydia' trong danh sách đơn bào — thực tế theo Giáo trình tr. 53 đúng phải là đơn bào (Trichomonas, Giardia, amip); Chlamydia là vi khuẩn nội bào trị bằng Macrolide/Doxycycline!",
        "clinical_pearls": "Viêm vùng miệng kỵ khí / áp xe ổ bụng / viêm đại tràng giả mạc / viêm âm đạo Trichomonas → nghĩ ngay Metronidazole!",
        "slide_vs_book_note": "Slide 2026 tr. 56–57 ghi nhầm 'chlamydia' trong nhóm đơn bào; Giáo trình tr. 53 ghi chính xác Trichomonas, Giardia, amip.",
        "source_ref": "Slide KS 2026 tr. 56–57; Giáo trình tr. 53",
        "drugs": [
            ("Metronidazole", "5-Nitro-Imidazole", "Uống / Tiêm IV / Đặt", 1, "Vi khuẩn kỵ khí bắt buộc (B. fragilis, C. difficile, kỵ khí miệng), H. pylori + đơn bào (Trichomonas, Giardia, amip); KHÔNG hiếu khí", "Cần khử nhóm nitro trong môi trường kỵ khí tạo gốc tự do cắt DNA; thấm rất tốt áp xe & TKTW", "Hiệu ứng Disulfiram với rượu, vị kim loại, nước tiểu sẫm màu, độc TK ngoại biên", "Slide 56–57; Sách tr. 53"),
            ("Tinidazole", "5-Nitro-Imidazole", "Uống", 0, "Tương tự Metronidazole (kỵ khí & đơn bào)", "t1/2 dài hơn Metronidazole, ít tác dụng phụ tiêu hóa hơn", "Hiệu ứng Disulfiram với rượu, vị kim loại", "Slide 56; Sách tr. 53"),
        ]
    },
    {
        "code": "rifamycin",
        "target_mechanism": "acid_nucleic",
        "target_label": "4. Ức chế tổng hợp Acid Nucleic (DNA / RNA)",
        "group_name": "Rifamycin (Rifampin / Rifampicin) & Rifaximin",
        "subgroup_name": "Ức chế RNA Polymerase phụ thuộc DNA",
        "action_type": "Diệt khuẩn",
        "mechanism_detail": "Gắn mạnh vào tiểu đơn vị β (mã hóa bởi gen rpoB) của enzym RNA POLYMERASE PHỤ THUỘC DNA của vi khuẩn → ức chế khởi đầu quá trình phiên mã tổng hợp mRNA (không tác động lên RNA polymerase nhân thực).",
        "spectrum": "Phổ rộng Gr+, Gr-, đặc biệt là thuốc HÀNG ĐẦU TRỊ LAO (Mycobacterium tuberculosis) và bệnh phong (M. leprae); dự phòng viêm màng não do Neisseria meningitidis và H. influenzae týp b; thấm màng sinh học (biofilm) tốt trên tụ cầu (luôn phải phối hợp!). Rifaximin (Slide 62) không hấp thu đường ruột → trị tiêu chảy du lịch & bệnh não gan.",
        "special_features": "KHÔNG BAO GIỜ DÙNG ĐƠN ĐỘC (trừ dự phòng ngắn ngày não mô cầu) vì vi khuẩn đột biến 1 bước trên gen rpoB kháng thuốc cực nhanh! (Câu 1 Clicker KS: ổ áp xe S. aureus nhạy Vancomycin, Teicoplanin, Daptomycin, Rifampin → khuyến cáo KHÔNG dùng đơn độc Rifampin!).",
        "adverse_effects": "• NHUỘM ĐỎ CAM CÁC DỊCH TIẾT CƠ THỂ (nước tiểu, mồ hôi, nước mắt, làm hỏng kính áp tròng — cần báo trước để bệnh nhân khỏi hoảng sợ!).\n• CẢM ỨNG CỰC MẠNH ENZYM GAN CYP450 (làm giảm mạnh nồng độ thuốc tránh thai, thuốc kháng đông warfarin, thuốc kháng HIV!).\n• Độc gan (tăng men gan, viêm gan), hội chứng giả cúm nếu dùng ngắt quãng.",
        "distinction_points": "LỖI IN GIÁO TRÌNH TRANG 53: Trang 53 in nhầm Rifampin ức chế 'DNA polymerase' — CHUẨN CHÍNH XÁC theo Giáo trình tr. 36, Slide & Simson là ức chế **RNA POLYMERASE phụ thuộc DNA**!",
        "clinical_pearls": "Nhớ 4 chữ R của Rifampin: **R**NA polymerase, **R**ed-orange body fluids, **R**apid resistance (gen rpoB → không dùng đơn độc), **R**amps up CYP450!",
        "slide_vs_book_note": "Slide 2026 tr. 62 bổ sung Rifaximin; Giáo trình tr. 36 ghi đúng RNA polymerase (nhưng tr. 53 in nhầm DNA polymerase).",
        "source_ref": "Slide KS 2026 tr. 7, 62; Giáo trình tr. 36, 52–53; Simson tr. 3",
        "drugs": [
            ("Rifampin (Rifampicin)", "Rifamycin", "Uống / Tiêm", 1, "M. tuberculosis (trụ cột lao), M. leprae, dự phòng N. meningitidis & H. influenzae, phối hợp diệt tụ cầu biofilm", "Ức chế RNA polymerase phụ thuộc DNA (gen rpoB); kháng thuốc cực nhanh nếu dùng đơn độc!", "Dịch cơ thể đỏ cam, cảm ứng cực mạnh CYP450, độc gan", "Sách tr. 36, 52–53; Simson tr. 3"),
            ("Rifaximin", "Rifamycin không hấp thu (Mới 2026)", "Uống (tại ruột)", 1, "Vi khuẩn đường ruột (tiêu chảy du lịch do E. coli, phòng bệnh não gan)", "Cập nhật Slide 2026 tr. 62: dẫn xuất Rifamycin không hấp thu vào máu, tác dụng tại chỗ đường tiêu hóa", "Ít tác dụng phụ toàn thân (đầy hơi, buồn nôn nhẹ)", "Slide KS 2026 tr. 62"),
        ]
    },

    # ========== NHÓM 5: ỨC CHẾ QUÁ TRÌNH BIẾN DƯỠNG (ACID FOLIC) & KHÁC ==========
    {
        "code": "folate_antagonists",
        "target_mechanism": "bien_duong",
        "target_label": "5. Ức chế quá trình biến dưỡng (Acid Folic) & Kháng sinh khác",
        "group_name": "Sulfonamide, Trimethoprim & Phối hợp Co-trimoxazole (TMP–SMX)",
        "subgroup_name": "Phong bế 2 bước liên tiếp tổng hợp Acid Folic (→ thiếu Purine/DNA)",
        "action_type": "Diệt khuẩn (khi phối hợp TMP–SMX) / Kìm khuẩn (đơn lẻ)",
        "mechanism_detail": "Vi khuẩn phải tự tổng hợp acid folic từ PABA (người hấp thu sẵn từ thức ăn → chọn lọc độc tính!).\n• Sulfonamide: Cấu trúc tương tự PABA → ức chế cạnh tranh enzym DIHYDROPTEROATE SYNTHETASE (DHPS) ngăn chuyển PABA thành acid dihydropteroic.\n• Trimethoprim / Pyrimethamine: Ức chế enzym DIHYDROFOLATE REDUCTASE (DHFR) ngăn chuyển dihydrofolate → tetrahydrofolate.\n• Phối hợp Sulfamethoxazole + Trimethoprim (tỷ lệ 5:1 — Co-trimoxazole): Phong bế 2 bước liên tiếp tạo TÁC DỤNG HIỆP ĐỒNG DIỆT KHUẨN!",
        "spectrum": "Phổ rộng nhiều Gr+ (kể cả CA-MRSA!) và Gr- (E. coli NK tiểu, Shigella, Salmonella, Stenotrophomonas maltophilia), Nocardia, và đặc biệt là thuốc HÀNG ĐẦU dự phòng & điều trị viêm phổi do nấm Pneumocystis jirovecii (PCP) ở bệnh nhân HIV/AIDS! Pyrimethamine trị sốt rét/Toxoplasma; Dapsone trị phong (M. leprae).",
        "special_features": "Dùng đơn lẻ Sulfonamide hoặc Trimethoprim chỉ KÌM KHUẨN và dễ bị kháng; phối hợp 2 thuốc (TMP–SMX) tạo tác dụng HIỆP ĐỒNG DIỆT KHUẨN (Câu 3 Đề Y20 & Câu 13 Quiz for Y!). Cơ chế đề kháng đặc trưng: thay đổi con đường biến dưỡng (sử dụng acid folic sẵn có thay cho PABA) hoặc đột biến giảm ái lực DHPS/DHFR.",
        "adverse_effects": "• Dị ứng nặng da niêm (Hội chứng STEVENS–JOHNSON / TEN!).\n• Kết tinh sỏi đường tiết niệu (cần uống nhiều nước).\n• THIẾU MÁU TAN MÁU CẤP ở người thiếu men G6PD.\n• VÀNG DA NHÂN NÃO (kernicterus) ở trẻ sơ sinh & thai phụ cuối thai kỳ (đẩy bilirubin khỏi albumin huyết tương).\n• Thiếu máu hồng cầu khổng lồ / giảm bạch cầu (ức chế tổng hợp folate — dùng kéo dài ở TMP).",
        "distinction_points": "Slide 2026 xếp nhóm này thành NHÓM CƠ CHẾ THỨ 5 (Ức chế quá trình biến dưỡng); Giáo trình gộp vào NHÓM 4 (Ức chế tổng hợp acid nucleic) vì thiếu folate sẽ làm thiếu purine để tổng hợp DNA!",
        "clinical_pearls": "Cặp hiệp đồng kinh điển nhất đề thi: Sulfamethoxazole + Trimethoprim (tỷ lệ 5:1). Nhớ: Sulfonamide = giống PABA (DHPS); Trimethoprim = ức chế DHFR.",
        "slide_vs_book_note": "Slide 2026 tr. 60–61 tách thành Nhóm 5; Giáo trình tr. 36–39, 52–53 gộp mục 2.4 acid nucleic và trình bày thêm Pyrimethamine & Dapsone.",
        "source_ref": "Slide KS 2026 tr. 60–61; Giáo trình tr. 36–39, 52–53; Simson tr. 3",
        "drugs": [
            ("Sulfamethoxazole (Sulfonamide)", "Sulfonamide", "Uống / Tiêm (phối hợp TMP)", 1, "Gr+, Gr- (NK tiểu, Nocardia, CA-MRSA), PCP khi phối hợp TMP", "Cấu trúc tương tự PABA → ức chế cạnh tranh dihydropteroate synthetase (DHPS)", "Dị ứng Stevens-Johnson, kết tinh đường niệu, tan máu thiếu G6PD, vàng da nhân não sơ sinh", "Slide 60–61; Sách tr. 36–39"),
            ("Trimethoprim", "Ức chế Dihydrofolate Reductase", "Uống / Tiêm (phối hợp SMX)", 1, "Hiệp đồng cực mạnh với Sulfamethoxazole tạo Co-trimoxazole (5:1)", "Ức chế chọn lọc dihydrofolate reductase (DHFR) của vi khuẩn mạnh hơn người hàng chục ngàn lần", "Thiếu máu hồng cầu khổng lồ, giảm bạch cầu, tăng K+ máu", "Slide 60–61; Sách tr. 38, 52"),
            ("Pyrimethamine", "Ức chế DHFR (ký sinh trùng)", "Uống", 0, "Sốt rét (Plasmodium), Toxoplasma gondii", "Ức chế DHFR; thường phối hợp Sulfadoxine hoặc Sulfadiazine", "Ức chế tủy xương (thiếu folate → bổ sung acid folinic)", "Giáo trình tr. 38, 52"),
            ("Dapsone", "Sulfone (tương tự PABA)", "Uống", 0, "Điều trị bệnh phong (Mycobacterium leprae), dự phòng PCP", "Ức chế tổng hợp acid folic giống Sulfonamide", "Tan máu ở người thiếu G6PD, methemoglobin máu", "Giáo trình tr. 38, 53"),
        ]
    },
    {
        "code": "antitb_and_others",
        "target_mechanism": "bien_duong",
        "target_label": "5. Ức chế quá trình biến dưỡng (Acid Folic) & Kháng sinh khác",
        "group_name": "Thuốc kháng lao (INH, Ethambutol, PZA, PAS) & Kháng sinh khác (Mupirocin, Nitrofurantoin)",
        "subgroup_name": "Chuyên biệt trực khuẩn lao & các thuốc cập nhật Slide 2026 tr. 62",
        "action_type": "Diệt khuẩn / Kìm khuẩn tùy thuốc",
        "mechanism_detail": "• Isoniazid (INH): Ức chế tổng hợp ACID MYCOLIC (thành phần đặc trưng vách trực khuẩn lao) — cần hoạt hóa bởi men catalase-peroxidase (katG) của M. tuberculosis.\n• Ethambutol: Ức chế arabinosyl transferase tổng hợp lớp arabinogalactan vách trực khuẩn lao.\n• PAS (Para-aminosalicylic acid): Tương tự PABA ức chế tổng hợp acid folic đặc hiệu trực khuẩn lao.\n• Mupirocin (Slide 62): Ức chế isoleucyl-tRNA synthetase ngăn tổng hợp protein vi khuẩn (bôi tại chỗ khử tụ cầu vàng MRSA mũi!).\n• Nitrofurantoin: Tạo chất trung gian phản ứng phá hỏng DNA/ribosome tại đường tiết niệu.",
        "spectrum": "• INH, Ethambutol, Pyrazinamide, PAS: Chuyên biệt trực khuẩn lao (Mycobacterium tuberculosis) — luôn phối hợp đa thuốc (RIPE: Rifampin + INH + Pyrazinamide + Ethambutol) chống kháng thuốc!\n• Mupirocin (bôi ngoài — Slide 62): Mạnh trên Staphylococcus aureus (gồm MRSA) và Streptococcus pyogenes (chốc lở, khử tụ cầu vùng mũi).\n• Novobiocin (Giáo trình tr. 36, 53): Ức chế DNA gyrase (tiểu đơn vị B), dùng định danh tụ cầu (S. saprophyticus kháng Novobiocin!).",
        "special_features": "Luôn lưu ý bệnh lao do VI KHUẨN M. tuberculosis gây ra nên thuốc điều trị lao LÀ THUỐC KHÁNG SINH (Câu 2 Clicker KS!).",
        "adverse_effects": "• INH: Viêm thần kinh ngoại biên (phòng bằng Vitamin B6 — Pyridoxine!), độc gan.\n• Ethambutol: VIÊM THẦN KINH THỊ GIÁC (mù màu đỏ–lục!).\n• Pyrazinamide: Độc gan, tăng acid uric máu (cơn Gout).\n• Mupirocin: Kích ứng nhẹ tại chỗ bôi.",
        "distinction_points": "Lưu ý mâu thuẫn nhỏ Giáo trình tr. 37 vs tr. 54 về PAS: bản chất PAS cạnh tranh PABA đặc hiệu trên trực khuẩn lao. Ghi nhớ mẹo độc tính 4 thuốc lao hàng đầu (RIPE): R = Red-orange/gan; I = Injures nerves (cần B6)/gan; P = acid uric/gan; E = Eyes (thần kinh thị giác)!",
        "clinical_pearls": "Mupirocin và Rifaximin là 2 kháng sinh được bổ sung mới nổi bật ở Slide 2026 trang 62!",
        "slide_vs_book_note": "Slide 2026 tr. 62 bổ sung Mupirocin và Rifaximin; Giáo trình tr. 37, 53–54 trình bày Isoniazid, Ethambutol, Pyrazinamide, PAS, Novobiocin.",
        "source_ref": "Slide KS 2026 tr. 62; Giáo trình tr. 36–37, 53–54",
        "drugs": [
            ("Isoniazid (INH)", "Thuốc kháng lao hàng 1", "Uống", 1, "Đặc hiệu Mycobacterium tuberculosis", "Ức chế tổng hợp acid mycolic vách trực khuẩn lao; thuốc hàng 1 trong phác đồ RIPE", "Viêm thần kinh ngoại biên (phòng bằng Vitamin B6), độc gan", "Slide 7; Sách tr. 37, 54"),
            ("Ethambutol", "Thuốc kháng lao hàng 1", "Uống", 0, "Đặc hiệu Mycobacterium tuberculosis", "Ức chế tổng hợp arabinogalactan vách trực khuẩn lao", "Viêm thần kinh thị giác (giảm thị lực, rối loạn phân biệt màu đỏ–xanh lục)", "Sách tr. 54"),
            ("Pyrazinamide (PZA)", "Thuốc kháng lao hàng 1", "Uống", 0, "Diệt trực khuẩn lao trong môi trường acid đại thực bào", "Thành phần cốt lõi giai đoạn tấn công phác đồ lao", "Độc gan, tăng acid uric máu (khởi phát Gout)", "Sách tr. 54"),
            ("PAS (Para-aminosalicylic acid)", "Thuốc kháng lao hàng 2", "Uống", 0, "Đặc hiệu trực khuẩn lao đa kháng", "Cấu trúc giống PABA ức chế chuyển hóa acid folic ở trực khuẩn lao", "Rối loạn tiêu hóa nặng, suy giáp", "Sách tr. 37, 54"),
            ("Mupirocin", "Kháng sinh tại chỗ (Mới 2026)", "Thuốc mỡ bôi da/mũi", 1, "S. aureus (kể cả MRSA) & S. pyogenes", "Cập nhật Slide 2026 tr. 62: ức chế isoleucyl-tRNA synthetase; dùng bôi trị chốc lở & khử người lành mang MRSA ở mũi", "Kích ứng nhẹ tại chỗ", "Slide KS 2026 tr. 62"),
            ("Novobiocin", "Coumarin ức chế DNA gyrase", "Xét nghiệm định danh", 0, "Cầu khuẩn Gram dương; dùng làm đĩa định danh S. saprophyticus (kháng) vs S. epidermidis (nhạy)", "Ức chế tiểu đơn vị B của DNA gyrase", "Phát ban, tăng bilirubin (hiện ít dùng lâm sàng)", "Sách tr. 36, 53"),
        ]
    },
]


DISTINCTION_PAIRS = [
    (
        "β-lactam (Penicillin/Cephalosporin) vs Glycopeptide (Vancomycin)",
        "• Đích gắn trên vách (Slide 75): β-lactam gắn ENZYM PBP (transpeptidase), còn Vancomycin gắn trực tiếp CƠ CHẤT D-Ala-D-Ala.\n• Phổ: β-lactam có nhiều thuốc trị cả Gr+ & Gr- (nhưng TH1–4 không trị MRSA); Vancomycin CHỈ trị Gr+ (đầu tay MRSA), KHÔNG trị Gr- (phân tử quá lớn không qua porin).\n• Đề kháng: MRSA đổi PBP2 → PBP2a; VRE đổi D-Ala-D-Ala → D-Ala-D-Lactate.",
        "Slide KS 2026 tr. 18, 75; Giáo trình tr. 33–34, 49, 59"
    ),
    (
        "Cephalosporin Thế hệ 3 (Ceftriaxone/Cefotaxime) vs (Ceftazidime/Cefoperazone)",
        "• Diệt Pseudomonas aeruginosa: CHỈ Ceftazidime và Cefoperazone diệt được P. aeruginosa; Ceftriaxone & Cefotaxime KHÔNG diệt được.\n• Thấm dịch não tủy (viêm màng não): Ceftriaxone, Cefotaxime, Ceftazidime ĐỀU thấm tốt; NGOẠI LỆ Cefoperazone KHÔNG thấm tốt vào TKTW!",
        "Slide KS 2026 tr. 12; Giáo trình tr. 43"
    ),
    (
        "Cephalosporin Thế hệ 4 (Cefepime) vs Thế hệ 5 (Ceftaroline)",
        "• MRSA: Ceftaroline (TH5) DIỆT ĐƯỢC MRSA; Cefepime (TH4) KHÔNG diệt MRSA.\n• Pseudomonas aeruginosa & AmpC: Cefepime (TH4) DIỆT MẠNH P. aeruginosa và BỀN với AmpC cảm ứng; Ceftaroline (TH5) KHÔNG tốt trên P. aeruginosa, Acinetobacter và ESBL!",
        "Slide KS 2026 tr. 12; Giáo trình tr. 43–44"
    ),
    (
        "Imipenem vs Meropenem vs Ertapenem (Nhóm Carbapenem)",
        "• DHP-1 ở thận: Imipenem BẮT BUỘC phối hợp Cilastatin (ức chế DHP-1); Meropenem & Ertapenem KHÔNG cần Cilastatin.\n• Co giật & Viêm màng não: Imipenem dễ gây co giật nhất; Meropenem ít co giật và thấm TKTW tốt.\n• Pseudomonas & Acinetobacter: Imipenem & Meropenem DIỆT MẠNH; Ertapenem KHÔNG có tác dụng trên P. aeruginosa & Acinetobacter!",
        "Slide KS 2026 tr. 15; Giáo trình tr. 44–45"
    ),
    (
        "Colistin (Polymyxin) vs Daptomycin (Lipopeptide) — Cùng tác động màng TB",
        "• Phổ ĐỐI LẬP HOÀN TOÀN: Colistin CHỈ diệt trực khuẩn Gram âm hiếu khí (gắn LPS — vũ khí cuối cho NDM-1/CRAB/CRPA); Daptomycin CHỈ diệt vi khuẩn Gram dương (phụ thuộc Ca²⁺ gây thoát K⁺ khử cực màng — trị MRSA/VRE).\n• Độc tính & Chống chỉ định: Colistin rất độc thận & ngừng thở; Daptomycin gây tiêu cơ vân (theo dõi CPK ≥ 5×) và BỊ SURFACTANT PHỔI BẤT HOẠT → KHÔNG trị viêm phổi!",
        "Slide KS 2026 tr. 23–26; Giáo trình tr. 48–50"
    ),
    (
        "Aminoglycoside vs Tetracycline — Cùng gắn tiểu đơn vị 30S",
        "• Kiểu tác dụng: Aminoglycoside DIỆT KHUẨN (đọc sai mã mRNA + vỡ polysome); Tetracycline KÌM KHUẨN (chặn aminoacyl-tRNA vào vị trí A).\n• Phổ: Aminoglycoside mạnh trên Gr- hiếu khí và KHÔNG diệt kỵ khí (vận chuyển cần O₂); Tetracycline phổ rất rộng gồm VK nội bào (Mycoplasma, Chlamydia, Rickettsia) & kỵ khí.\n• ADR đặc trưng: Aminoglycoside độc tai & độc thận; Tetracycline vàng răng trẻ < 8 tuổi/thai phụ & nhạy cảm ánh sáng.",
        "Slide KS 2026 tr. 29–36, 74; Giáo trình tr. 35, 45–46"
    ),
    (
        "Linezolid (Oxazolidinone) vs Chloramphenicol (Phenicol) — Cùng gắn 50S & Độc tủy",
        "• Cơ chế trên 50S: Linezolid chặn tạo phức hợp khởi đầu 70S (vị trí độc nhất → không kháng chéo); Chloramphenicol ức chế peptidyl transferase.\n• Độc tính huyết học: Linezolid gây GIẢM TIỂU CẦU CÓ HỒI PHỤC (+ hội chứng Serotonin); Chloramphenicol gây SUY TỦY KHÔNG HỒI PHỤC (thiếu máu bất sản) + HỘI CHỨNG XÁM SƠ SINH (Gray Baby).\n• Phổ: Linezolid CHỈ Gram dương (MRSA/VRE); Chloramphenicol phổ rộng Gr+, Gr-, kỵ khí.",
        "Slide KS 2026 tr. 45–48, 74; Giáo trình tr. 46–47, 51"
    ),
    (
        "Clindamycin (Lincosamide) vs Metronidazole (5-Nitro-Imidazole) — Trị kỵ khí",
        "• Đích tác động: Clindamycin gắn 50S ức chế protein (kìm khuẩn); Metronidazole tạo gốc tự do làm đứt gãy DNA (diệt khuẩn).\n• Phổ: Clindamycin mạnh kỵ khí TRÊN cơ hoành + cầu khuẩn Gr+, nhưng là nguyên nhân hàng đầu gây viêm đại tràng giả mạc C. difficile và KHÔNG thấm TKTW; Metronidazole mạnh kỵ khí DƯỚI cơ hoành + C. difficile + đơn bào (Trichomonas, Giardia, amip), thấm TKTW tốt, KHÔNG diệt Gr+ hiếu khí!\n• ADR kinh điển: Clindamycin → viêm đại tràng giả mạc; Metronidazole → hiệu ứng Disulfiram khi uống rượu.",
        "Slide KS 2026 tr. 41–44, 56–57; Giáo trình tr. 48, 53"
    ),
    (
        "Ciprofloxacin (Quinolone TH2) vs Levofloxacin / Moxifloxacin (FQ hô hấp)",
        "• Pseudomonas aeruginosa: Ciprofloxacin mạnh nhất đường uống trên P. aeruginosa; Moxifloxacin yếu trên Pseudomonas và không đạt nồng độ nước tiểu.\n• Phế cầu (S. pneumoniae) & hô hấp: Ciprofloxacin yếu trên phế cầu; Levofloxacin & Moxifloxacin mạnh trên phế cầu & VK không điển hình (Moxifloxacin phủ thêm kỵ khí B. fragilis).\n• Lưu ý phân loại: Slide 2026 xếp Moxifloxacin ở TH3, Giáo trình tr. 50 xếp ở TH4!",
        "Slide KS 2026 tr. 53–54; Giáo trình tr. 49–50"
    ),
    (
        "ESBL vs AmpC cảm ứng vs Carbapenemase (Kháng β-lactam)",
        "• ESBL: Hủy Penicillin, Aztreonam, Ceph TH1–5 → CÒN NHẠY Carbapenem & Cephamycin (Cefoxitin/Cefotetan); BỊ ỨC CHẾ bởi clavulanate/sulbactam/tazobactam.\n• AmpC cảm ứng: Hủy hầu hết β-lactam kể cả Cephamycin & BLI cổ điển → CÒN NHẠY Cefepime (TH4) & Carbapenem.\n• Carbapenemase: Hủy cả Carbapenem! Lớp A (KPC → Ceftazidime-avibactam), Lớp B/MBL (NDM-1 → Colistin hoặc Aztreonam-avibactam / Cefiderocol), Lớp D (OXA-48).",
        "Slide KS 2026 tr. 71; Giáo trình tr. 55–56"
    ),
    (
        "Vancomycin vs Aztreonam (Monobactam) — Phổ đối lập hoàn toàn",
        "• Vancomycin (Glycopeptide): CHỈ diệt vi khuẩn GRAM DƯƠNG (gồm MRSA); hoàn toàn KHÔNG tác dụng trực khuẩn Gram âm.\n• Aztreonam (Monobactam): CHỈ diệt TRỰC KHUẨN GRAM ÂM HIẾU KHÍ (gồm P. aeruginosa); hoàn toàn KHÔNG tác dụng Gram dương và kỵ khí; không dị ứng chéo Penicillin!",
        "Slide KS 2026 tr. 8, 18; Giáo trình tr. 44, 49"
    ),
    (
        "Linezolid vs Quinupristin–Dalfopristin — Điều trị VRE",
        "• Enterococcus faecalis: Linezolid DIỆT ĐƯỢC cả E. faecium và E. faecalis; Quinupristin–Dalfopristin CHỈ diệt E. faecium và KHÔNG tác dụng trên E. faecalis!\n• Đường dùng: Linezolid có dạng uống sinh khả dụng ~100%; Quinupristin–Dalfopristin chỉ truyền tĩnh mạch trung tâm (hay gây đau cơ – đau khớp).",
        "Slide KS 2026 tr. 45, 49; Giáo trình tr. 51"
    ),
]


def seed_antibiotics(conn, doc_id_map: dict):
    """Idempotently seed all Antibiotic Materials, Groups, Drugs, and 8-type Flashcards."""
    ts = now_iso()

    # Clear & re-sync only if antibiotic_groups is empty
    existing = conn.execute("SELECT COUNT(*) FROM antibiotic_groups").fetchone()[0]
    if existing > 0:
        return {"groups": existing, "drugs": conn.execute("SELECT COUNT(*) FROM antibiotic_drugs").fetchone()[0],
                "flashcards": conn.execute("SELECT COUNT(*) FROM antibiotic_flashcards").fetchone()[0]}

    # 1. Seed antibiotic_materials linked to real documents
    materials = [
        ("Slide Thuốc Kháng Sinh Y1 (Cập nhật 2026)", "THUỐC KHÁNG SINH Y1 2026.pdf", doc_id_map.get("slide_ks_2026"),
         "Slide bài giảng 75 trang của GS.TS. Nguyễn Thanh Bảo & ThS.BS. Lê Thị Ánh Phúc Nhi: 5 đích tác động, bảng Penicillin/Cephalosporin, Cefiderocol, Bảng 5 BL/BLI mới 2026, Mupirocin, Rifaximin."),
        ("Giáo trình Vi sinh đại cương YDS — Bài Thuốc kháng sinh (tr. 31–67)", "Vi Sinh.pdf", doc_id_map.get("book_ks"),
         "Toàn văn 37 trang giáo trình YDS về cơ chế, phân loại chi tiết, Lipoglycopeptide, cơ chế đề kháng, bảng Bush–Jacoby/Ambler, nguyên tắc phối hợp & 15 câu tự lượng giá."),
        ("Bảng tổng hợp đối chiếu Thuốc Kháng Sinh (Simson)", "THUỐC-KHÁNG-SINH-_-SIMSON.pdf", doc_id_map.get("ks_simson"),
         "Tài liệu tổng hợp nhanh đối chiếu tác động, nhóm/thế hệ, thuốc đại diện, phổ vi khuẩn, lưu ý lâm sàng và ADR."),
    ]
    for title, fn, did, desc in materials:
        conn.execute(
            "INSERT INTO antibiotic_materials (title, filename, document_id, description, synced_at) VALUES (?,?,?,?,?)",
            (title, fn, did, desc, ts),
        )

    group_count = 0
    drug_count = 0
    card_count = 0

    for order_idx, g in enumerate(ANTIBIOTIC_GROUPS, 1):
        cur = conn.execute(
            """INSERT INTO antibiotic_groups
               (code, target_mechanism, target_label, group_name, subgroup_name, action_type,
                mechanism_detail, spectrum, special_features, adverse_effects, distinction_points,
                clinical_pearls, slide_vs_book_note, source_ref, sort_order)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                g["code"], g["target_mechanism"], g["target_label"], g["group_name"], g["subgroup_name"],
                g["action_type"], g["mechanism_detail"], g["spectrum"], g["special_features"],
                g["adverse_effects"], g["distinction_points"], g["clinical_pearls"],
                g["slide_vs_book_note"], g["source_ref"], order_idx
            ),
        )
        gid = cur.lastrowid
        group_count += 1

        drug_names = []
        for d in g["drugs"]:
            dname, gen, route, hi, spec, feat, adr, sref = d
            drug_names.append(dname)
            dcur = conn.execute(
                """INSERT INTO antibiotic_drugs
                   (group_id, drug_name, generation_or_subgroup, route, is_highlighted_slide,
                    spectrum_note, key_feature, adr_note, source_ref)
                   VALUES (?,?,?,?,?,?,?,?,?)""",
                (gid, dname, gen, route, hi, spec, feat, adr, sref),
            )
            did = dcur.lastrowid
            drug_count += 1

            # Card Type 2: drug_to_group (Tên thuốc -> Nhóm thuốc tương ứng + đặc điểm cốt lõi)
            conn.execute(
                """INSERT INTO antibiotic_flashcards
                   (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
                   VALUES (?,?,?,?,?,?,?,?)""",
                (
                    gid, did, "drug_to_group", "Tên thuốc → Nhóm thuốc",
                    f"Thuốc kháng sinh **{dname}** thuộc nhóm / phân nhóm nào và có cơ chế chính là gì?",
                    f"**Nhóm:** {g['group_name']} ({gen})\n**Đích tác động:** {g['target_label']} ({g['action_type']})\n**Đặc điểm nổi bật:** {feat}\n**ADR lưu ý:** {adr}",
                    f"Đường dùng: {route}",
                    sref or g["source_ref"]
                ),
            )
            card_count += 1

        # Card Type 1: group_to_drugs
        conn.execute(
            """INSERT INTO antibiotic_flashcards
               (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                gid, None, "group_to_drugs", "Tên nhóm → Thuốc đại diện",
                f"Hãy kể tên các thuốc đại diện thuộc nhóm **{g['group_name']}**?",
                "**Các thuốc trong tài liệu:** " + ", ".join(drug_names) + f"\n\n**Ghi chú phân nhóm:** {g['subgroup_name']}",
                f"Gồm {len(drug_names)} thuốc đại diện trong tài liệu YDS",
                g["source_ref"]
            ),
        )
        card_count += 1

        # Card Type 3: group_to_mech
        conn.execute(
            """INSERT INTO antibiotic_flashcards
               (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                gid, None, "group_to_mech", "Nhóm thuốc → Cơ chế tác dụng",
                f"Trình bày **cơ chế tác dụng** và kiểu diệt/kìm khuẩn của nhóm **{g['group_name']}**?",
                f"**Đích tác động:** {g['target_label']} — **{g['action_type']}**\n\n{g['mechanism_detail']}",
                f"Kiểu tác dụng: {g['action_type']}",
                g["source_ref"]
            ),
        )
        card_count += 1

        # Card Type 4: mech_to_group
        short_mech = g["mechanism_detail"].split(".")[0].strip() + "."
        conn.execute(
            """INSERT INTO antibiotic_flashcards
               (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                gid, None, "mech_to_group", "Cơ chế → Nhóm kháng sinh",
                f"Nhóm kháng sinh nào hoạt động theo cơ chế sau:\n\"{short_mech}\"",
                f"**{g['group_name']}**\n• Thuốc tiêu biểu: {', '.join(drug_names[:5])}\n• Kiểu tác dụng: {g['action_type']}",
                g["target_label"],
                g["source_ref"]
            ),
        )
        card_count += 1

        # Card Type 5: group_to_spectrum
        conn.execute(
            """INSERT INTO antibiotic_flashcards
               (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                gid, None, "group_to_spectrum", "Nhóm thuốc → Phổ kháng khuẩn",
                f"Nêu **phổ kháng khuẩn** (và các ngoại lệ không tác dụng nếu có) của nhóm **{g['group_name']}**?",
                g["spectrum"],
                f"Lưu ý lâm sàng: {g['clinical_pearls'][:110]}",
                g["source_ref"]
            ),
        )
        card_count += 1

        # Card Type 6: adr_to_group
        conn.execute(
            """INSERT INTO antibiotic_flashcards
               (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                gid, None, "adr_to_group", "Tác dụng phụ (ADR) → Nhóm thuốc",
                f"Tác dụng không mong muốn đặc trưng sau đây gợi ý đến **nhóm kháng sinh nào**?\n\n{g['adverse_effects']}",
                f"**{g['group_name']}**\n• Đại diện: {', '.join(drug_names[:6])}\n• Đích tác động: {g['target_label']}",
                f"Thuộc nhóm đích: {g['target_label']}",
                g["source_ref"]
            ),
        )
        card_count += 1

        # Card Type 7: feature_to_group
        conn.execute(
            """INSERT INTO antibiotic_flashcards
               (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                gid, None, "feature_to_group", "Đặc điểm riêng → Nhóm thuốc",
                f"Đặc điểm nổi bật sau đây thuộc về **nhóm kháng sinh nào**?\n\n{g['special_features']}",
                f"**{g['group_name']}**\n• Thuốc đại diện: {', '.join(drug_names[:6])}",
                g["subgroup_name"],
                g["source_ref"]
            ),
        )
        card_count += 1

    # Card Type 8: distinction_pair (Hai nhóm dễ nhầm lẫn -> Điểm khác biệt)
    for pair_title, pair_diff, pair_ref in DISTINCTION_PAIRS:
        conn.execute(
            """INSERT INTO antibiotic_flashcards
               (group_id, drug_id, card_type, card_type_label, front, back, hint, source_ref)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                None, None, "distinction_pair", "Phân biệt 2 nhóm dễ nhầm",
                f"Hãy chỉ ra **những điểm khác biệt cốt lõi** giữa:\n**{pair_title}**",
                pair_diff,
                "Điểm rất hay ra trong câu hỏi trắc nghiệm phân biệt YDS!",
                pair_ref
            ),
        )
        card_count += 1

    conn.commit()
    return {"groups": group_count, "drugs": drug_count, "flashcards": card_count}
