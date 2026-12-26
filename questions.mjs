// Mỗi dòng: bài | câu hỏi | đáp án đúng | ba phương án nhiễu | giải thích.
const bank = `
1|Bậc của −5x²y³ là bao nhiêu?|5|−5|6|3|Cộng các số mũ 2 + 3 = 5.
1|Đơn thức nào đồng dạng với 7x²y?|−3x²y|−3xy²|7x²|7xy|Hai đơn thức có cùng phần biến x²y.
2|Thu gọn 2x² + 5x − 2x² − 3x.|2x|8x|4x² + 2x|−2x|Hai hạng tử bậc hai triệt tiêu; 5x − 3x = 2x.
2|Bậc của 3x²y − xy + 2 là bao nhiêu?|3|2|4|1|Hạng tử 3x²y có bậc 2 + 1 = 3, cao nhất.
3|Tính (2x² + x − 1) + (x² − 4x + 3).|3x² − 3x + 2|3x² + 5x + 2|x² − 3x + 2|3x² − 3x − 4|Cộng hệ số của các hạng tử cùng bậc.
3|Tính (4x − 1) − (x + 2).|3x − 3|3x + 1|5x + 1|5x − 3|Đổi dấu cả x và 2 trong ngoặc thứ hai.
4|Khai triển (x + 3)(x + 2).|x² + 5x + 6|x² + 6|x² + 6x + 5|x² + x + 6|Hai tích chéo 2x và 3x cộng lại thành 5x.
4|Tính −2x(3x − 4y).|−6x² + 8xy|−6x² − 8xy|6x² + 8xy|−6x + 8y|Nhân −2x với từng hạng tử; tích hai số âm có dấu dương.
5|Tính (15x³ − 10x²) : (5x).|3x² − 2x|3x³ − 2x²|3x² − 2|3x − 2x²|Chia từng hệ số cho 5 và giảm số mũ của x đi 1.
5|Tính 18x³y² : (−6xy).|−3x²y|3x²y|−3xy|−3x²y²|18 : (−6) = −3; số mũ tương ứng còn 2 và 1.
6|Khai triển (x − 5)².|x² − 10x + 25|x² − 25|x² + 10x + 25|x² − 5x + 25|Hạng tử giữa bằng −2·x·5.
6|Phân tích 9x² − 16.|(3x − 4)(3x + 4)|(9x − 4)(x + 4)|(3x − 4)²|(3x + 4)²|Đây là hiệu của (3x)² và 4².
6|Tính nhanh 48² − 52².|−400|400|−16|−4|Áp dụng hiệu hai bình phương: (48 − 52)(48 + 52) = −4·100.
7|Hệ số của x² trong (x + 3)³ là bao nhiêu?|9|3|27|6|Hạng tử x² là 3·x²·3 = 9x².
7|Khai triển (x − 1)³.|x³ − 3x² + 3x − 1|x³ − 1|x³ − 3x² − 3x − 1|x³ + 3x² + 3x − 1|Dùng lập phương của hiệu, các dấu lần lượt là +, −, +, −.
8|Phân tích x³ − 8.|(x − 2)(x² + 2x + 4)|(x − 2)(x² − 2x + 4)|(x + 2)(x² − 2x + 4)|(x − 2)³|8 = 2³; áp dụng công thức hiệu hai lập phương.
8|Phân tích a³ + 1.|(a + 1)(a² − a + 1)|(a + 1)(a² + a + 1)|(a − 1)(a² + a + 1)|(a + 1)³|Dùng công thức tổng hai lập phương với B = 1.
9|Phân tích 5x² − 15x.|5x(x − 3)|5x(x + 3)|5(x − 3)|x(5x − 3)|Đặt nhân tử chung 5x.
9|Phân tích hoàn toàn x³ − 4x.|x(x − 2)(x + 2)|x(x − 2)²|x(x² + 4)|(x − 2)(x + 2)|Đặt x rồi phân tích x² − 4 thành hiệu hai bình phương.
9|Tập nghiệm của x² − 6x + 9 = 0 là gì?|{3}|{−3}|{0; 3}|{−3; 3}|Vế trái bằng (x − 3)², nên x = 3.
10|Tổng bốn góc trong một tứ giác lồi là bao nhiêu?|360°|180°|270°|540°|Một đường chéo chia tứ giác lồi thành hai tam giác.
10|Tứ giác có ba góc 92°, 88° và 105°. Góc còn lại bằng bao nhiêu?|75°|65°|85°|95°|Lấy 360° − (92° + 88° + 105°) = 75°.
11|Trong hình thang cân ABCD có AB ∥ CD và góc A là 65°, góc B bằng bao nhiêu?|65°|115°|90°|130°|Hai góc kề đáy AB bằng nhau.
11|AC = 13 cm trong hình thang cân ABCD. BD dài bao nhiêu?|13 cm|6,5 cm|26 cm|9 cm|Hai đường chéo của hình thang cân bằng nhau.
12|O là giao điểm hai đường chéo của hình bình hành ABCD. Nếu BO = 4 cm thì BD bằng bao nhiêu?|8 cm|4 cm|2 cm|12 cm|O là trung điểm BD nên BD = 2BO.
12|Góc A của hình bình hành ABCD bằng 72°. Góc D bằng bao nhiêu?|108°|72°|36°|144°|Hai góc kề của hình bình hành bù nhau.
13|Một hình bình hành có thêm điều kiện nào đủ để là hình chữ nhật?|Một góc vuông|Hai đường chéo vuông góc|Hai cạnh kề bằng nhau|Hai cạnh đối bằng nhau|Góc đối bằng nhau và hai góc kề bù nhau, nên cả bốn góc đều vuông.
13|Hai đường chéo hình chữ nhật ABCD cắt nhau tại O. Nếu OA = 7 cm thì BD bằng bao nhiêu?|14 cm|7 cm|3,5 cm|21 cm|AC = 2OA = 14 cm và BD = AC.
14|Hai đường chéo của hình thoi tạo với nhau góc bao nhiêu?|90°|45°|60°|120°|Hai đường chéo của hình thoi vuông góc.
14|Hình chữ nhật có hai cạnh kề bằng nhau là hình gì?|Hình vuông|Hình thang cân không có góc vuông|Tam giác đều|Ngũ giác đều|Có bốn góc vuông và bốn cạnh bằng nhau.
15|Trong ΔABC, D ∈ AB, E ∈ AC và DE ∥ BC. AD = 3, AB = 9, AC = 12. Tìm AE.|4|3|6|9|AE = AC · AD/AB = 12·3/9 = 4.
15|Trong ΔABC, DE ∥ BC, D ∈ AB, E ∈ AC. AD = 3, DB = 2, AE = 6. Tìm EC.|4|3|6|9|AD/DB = AE/EC, nên EC = 6·2/3 = 4.
15|D ∈ AB, E ∈ AC, AD = 2, DB = 4, AE = 3, EC = 6. Suy ra điều gì?|DE ∥ BC|DE ⟂ BC|D là trung điểm AB|E là trung điểm AC|AD/DB = AE/EC = 1/2 nên DE ∥ BC theo định lí đảo.
15|DE ∥ BC, D ∈ AB, E ∈ AC. Biết AD = 6, AB = 10, BC = 15. Tìm DE.|9|6|10|12|Hệ quả Thalès cho DE/BC = AD/AB = 3/5.
16|M và N là trung điểm của AB và AC trong ΔABC. BC = 18 cm. Tìm MN.|9 cm|18 cm|36 cm|6 cm|Đường trung bình MN bằng nửa cạnh BC.
16|M và N là trung điểm AB và AC. MN = 6,5 cm. Tìm BC.|13 cm|6,5 cm|3,25 cm|19,5 cm|BC = 2MN.
16|M là trung điểm AB. Đường qua M song song BC cắt AC tại N. Biết AC = 10 cm. Tìm AN.|5 cm|4 cm|6 cm|10 cm|AN/AC = AM/AB = 1/2, nên AN = 5 cm.
17|AD phân giác góc A, D nằm trên BC. AB = 8 và AC = 12. Tỉ số BD/DC là gì?|2/3|3/2|1/2|4/3|BD/DC = AB/AC = 8/12 = 2/3.
17|AD phân giác góc A. AB : AC = 2 : 3 và BC = 25. Tính BD.|10|15|12,5|5|BD chiếm 2 trong 5 phần bằng nhau của BC.
17|AD phân giác góc A. AB = 9, AC = 12, BD = 6. Tính DC.|8|4,5|9|12|DC = BD·AC/AB = 6·12/9 = 8.
18|Giá trị nào là dữ liệu định lượng?|Chiều cao học sinh|Màu áo yêu thích|Tên lớp|Môn thể thao yêu thích|Chiều cao là số đo.
18|Dữ liệu nào là dữ liệu định tính?|Loại nhạc yêu thích|Số bài hát đã nghe|Thời lượng nghe nhạc|Số học sinh tham gia|Loại nhạc là một nhóm phân loại.
18|Muốn biết món ăn yêu thích của cả lớp, nên hỏi nhóm nào?|Tất cả học sinh trong lớp|Chỉ các bạn ở bàn đầu|Chỉ bạn lớp trưởng|Chỉ các bạn thích món A|Hỏi cả lớp giúp bao quát đầy đủ đối tượng cần khảo sát.
19|Biểu diễn tỉ lệ bốn nhóm trong một tổng thể, nên chọn loại nào?|Hình quạt tròn|Đoạn thẳng|Sơ đồ cây|Trục số|Mỗi hình quạt biểu diễn phần của nhóm trong tổng thể.
19|Theo dõi nhiệt độ từng ngày trong tuần, biểu đồ nào thể hiện xu hướng rõ?|Đoạn thẳng|Hình quạt tròn|Sơ đồ cây|Bản đồ|Các điểm nối theo thứ tự thời gian làm rõ xu hướng.
19|Một nhóm chiếm 25% tổng thể. Góc ở tâm của hình quạt tương ứng bằng bao nhiêu?|90°|25°|45°|120°|25% · 360° = 90°.
20|Số lượt mượn sách từ 40 lên 50. Tăng bao nhiêu phần trăm?|25%|20%|10%|50%|Lấy mức tăng chia cho số ban đầu: (50 − 40)/40 = 25%.
20|Ba cột biểu diễn 12, 18, 15 lượt. Chênh lệch lớn nhất là bao nhiêu?|6|3|15|30|Giá trị lớn nhất trừ nhỏ nhất: 18 − 12 = 6.
20|Trục dọc ghi đơn vị nghìn đồng. Cột đạt mức 27 biểu diễn bao nhiêu tiền?|27 000 đồng|270 đồng|2 700 đồng|27 đồng|27 nghìn đồng bằng 27 000 đồng.
20|Số lượt đọc theo ba tháng là 16, 24, 20. Trung bình mỗi tháng bao nhiêu lượt?|20|24|18|22|Cộng ba giá trị được 60 rồi chia 3.
21|Điều kiện xác định của (x + 3)/(x − 5) là gì?|x ≠ 5|x ≠ −3|x ≠ 0|x = 5|Mẫu x − 5 phải khác 0.
21|Phân thức nào bằng 2x/3?|6x/9|2x/9|6x/3|2/(3x)|Nhân cả tử và mẫu của 2x/3 với 3.
21|Tính (x + 2)/(x − 1) tại x = 3.|5/2|3/2|1/2|5/4|Thay x = 3: tử bằng 5, mẫu bằng 2.
22|Rút gọn (x² − 9)/(x − 3) với x ≠ 3.|x + 3|x − 3|x² + 3|1|Tử số bằng (x − 3)(x + 3).
22|Rút gọn 6x²y/(9xy) với xy ≠ 0.|2x/3|2xy/3|2/3|3x/2|Chia cả tử và mẫu cho 3xy.
23|Tính 2/x + 3/(2x), x ≠ 0.|7/(2x)|5/(2x)|5/(3x)|7/x|Đổi 2/x thành 4/(2x) rồi cộng tử.
23|Tính (3x + 1)/(x − 2) − (x + 4)/(x − 2) với x ≠ 2.|(2x − 3)/(x − 2)|(2x + 5)/(x − 2)|(4x + 5)/(x − 2)|2x − 3|Giữ mẫu, tử mới là 3x + 1 − x − 4.
24|Tính (3x/5)·(10/(9x)), x ≠ 0.|2/3|3/2|2x/3|6/5|Nhân rồi rút gọn 30x/(45x).
24|Tính (x/4) : (x/6), x ≠ 0.|3/2|2/3|x²/24|1/24|Nhân x/4 với 6/x.
24|Điều kiện xác định của (x/3) : ((x − 1)/2) là gì?|x ≠ 1|x ≠ 0|x ≠ 2|x ≠ 3|Phân thức đứng sau dấu chia phải khác 0.
25|Giải 3x − 12 = 0.|x = 4|x = −4|x = 9|x = 36|Từ 3x = 12, chia hai vế cho 3.
25|Giải 2(x − 3) = x + 4.|x = 10|x = 2|x = −10|x = 6|Khai triển: 2x − 6 = x + 4, suy ra x = 10.
26|Hai số có tổng 45, số lớn hơn số bé 9. Số bé là bao nhiêu?|18|27|36|9|Gọi số bé là x: x + x + 9 = 45, nên x = 18.
26|Chiều dài hơn chiều rộng 4 m. Chu vi hình chữ nhật là 40 m. Tìm chiều rộng.|8 m|12 m|16 m|18 m|Nửa chu vi là 20 m. Gọi chiều rộng x, ta có x + x + 4 = 20.
27|Với y = 4x − 3, điểm nào nằm trên đồ thị?| (2; 5)|(2; 8)|(0; 3)|(1; 4)|Tại x = 2, ta có y = 4·2 − 3 = 5.
27|Với f(x) = x² + 2, tính f(−3).|11|−7|8|−11|(−3)² + 2 = 9 + 2.
28|Hàm số nào là hàm số bậc nhất?|y = −2x + 5|y = x² + 2|y = 5|y = 3/x|Hệ số của x là −2, khác 0.
28|Đồ thị y = 2x − 6 cắt trục hoành tại điểm nào?|(3; 0)|(0; −6)|(−3; 0)|(0; 3)|Trên trục hoành, y = 0. Giải 2x − 6 = 0 được x = 3.
29|Hệ số góc của y = −4x + 3 là gì?|−4|3|4|−3|Hệ số đứng trước x là −4.
29|Đường thẳng nào song song với y = 2x + 1?|y = 2x − 5|y = −2x + 1|y = x + 2|y = 2x + 1|Cùng hệ số góc 2 và khác tung độ gốc.
30|Xúc xắc có 6 mặt. Mặt nào thuận lợi cho biến cố số chấm lớn hơn 4?|5 và 6|4, 5 và 6|1, 2 và 3|2, 4 và 6|Điều kiện lớn hơn 4 chỉ nhận 5 và 6.
30|Lấy một thẻ từ các thẻ ghi số 1 đến 9. Có bao nhiêu kết quả có thể theo số trên thẻ?|9|8|10|1|Mỗi số từ 1 đến 9 là một kết quả.
30|Tung hai đồng xu, phân biệt xu thứ nhất và xu thứ hai. Có bao nhiêu khả năng về mặt xuất hiện?|4|2|3|6|Bốn khả năng là NN, NS, SN, SS với N là ngửa, S là sấp.
31|Gieo một xúc xắc cân đối. Xác suất được số chấm chẵn là bao nhiêu?|1/2|1/3|1/6|2/3|Có 3 mặt chẵn trong 6 mặt đồng khả năng.
31|Bốc đều một thẻ từ 1 đến 10. Xác suất thẻ chia hết cho 4 là bao nhiêu?|1/5|2/5|1/4|1/10|Chỉ có 4 và 8, nên xác suất là 2/10 = 1/5.
31|Túi có 3 bi đỏ và 5 bi xanh cùng loại. Lấy ngẫu nhiên một bi. Xác suất lấy bi xanh là bao nhiêu?|5/8|3/8|3/5|1/5|Có 5 viên xanh trong tổng số 8 viên.
32|Tung 60 lần, được 27 lần ngửa. Xác suất thực nghiệm của ngửa là bao nhiêu?|45%|27%|55%|50%|27/60 = 0,45 = 45%.
32|Thử 100 lần, một biến cố xảy ra 36 lần. Tần suất của biến cố là gì?|0,36|0,64|3,6|0,036|Chia số lần xảy ra 36 cho số lần thử 100.
32|Một đội ném trúng 18 trong 30 lượt. Tần suất ném trượt là gì?|40%|60%|18%|12%|Có 12 lượt trượt, nên tần suất là 12/30 = 40%.
32|Với đồng xu cân đối, nhận xét nào phù hợp khi tăng mạnh số lần tung?|Tần suất ngửa thường gần 1/2|Tần suất ngửa bắt buộc bằng 1/2|Tần suất ngửa luôn bằng 1|Số lần ngửa luôn bằng 0|Tần suất có xu hướng gần xác suất chứ không nhất thiết bằng đúng.
33|Nếu ΔABC ∼ ΔMNP, góc B tương ứng với góc nào?|Góc N|Góc M|Góc P|Góc A|B và N đứng ở vị trí thứ hai.
33|ΔABC ∼ ΔDEF và AB/DE = 3/2. Nếu EF = 8 thì BC bằng bao nhiêu?|12|6|8|10|BC/EF = 3/2, nên BC = 12.
34|Hai tam giác có ba cạnh lần lượt 4, 6, 8 và 6, 9, 12. Đồng dạng theo trường hợp nào?|Cạnh–cạnh–cạnh|Góc–góc|Cạnh–góc–cạnh|Không đồng dạng|Ba tỉ số cạnh tương ứng đều bằng 2/3.
34|Hai tam giác có hai cặp góc tương ứng bằng nhau. Dùng trường hợp nào?|Góc–góc|Cạnh–cạnh–cạnh|Cạnh–góc–cạnh|Không đủ dữ kiện|Hai cặp góc bằng nhau đủ kết luận đồng dạng.
35|Hai cạnh góc vuông dài 9 cm và 12 cm. Cạnh huyền dài bao nhiêu?|15 cm|21 cm|13 cm|18 cm|Cạnh huyền bằng √(81 + 144) = 15 cm.
35|Bộ độ dài nào tạo thành tam giác vuông?|5, 12, 13|4, 5, 6|5, 6, 7|6, 8, 11|5² + 12² = 13², áp dụng định lí Pythagore đảo.
36|Hai tam giác vuông có một cặp góc nhọn cùng 38°. Kết luận nào đúng?|Hai tam giác đồng dạng|Hai tam giác nhất thiết bằng nhau|Hai tam giác không đồng dạng|Hai tam giác đều|Có một cặp góc vuông và một cặp góc nhọn tương ứng bằng nhau.
36|Hai tam giác vuông có cạnh góc vuông lần lượt 3, 7 và 6, 14. Tỉ số đồng dạng từ tam giác thứ nhất sang tam giác thứ hai là bao nhiêu (lấy cạnh hình một chia cạnh hình hai)?|1/2|2|3/7|1|3/6 = 7/14 = 1/2.
37|Một đoạn dài 8 cm được phóng to theo tỉ số 1,5. Đoạn mới dài bao nhiêu?|12 cm|10 cm|9,5 cm|16 cm|Độ dài mới bằng 8·1,5 = 12.
37|Ảnh gốc 18 cm × 12 cm. Ảnh nào đồng dạng với ảnh gốc?|12 cm × 8 cm|12 cm × 9 cm|10 cm × 8 cm|20 cm × 12 cm|18/12 = 12/8 = 3/2.
38|Đáy của hình chóp tam giác đều là hình gì?|Tam giác đều|Hình vuông|Tam giác vuông|Hình thang cân|Ba cạnh của đáy bằng nhau.
38|Hình chóp tam giác đều có bao nhiêu mặt bên?|3|2|4|6|Mỗi cạnh đáy ứng với một mặt bên.
38|Cạnh đáy 8 cm, trung đoạn 5 cm. Diện tích xung quanh hình chóp tam giác đều bằng bao nhiêu?|60 cm²|40 cm²|120 cm²|30 cm²|Nửa chu vi đáy là 12 cm, nhân trung đoạn được 60 cm².
38|Diện tích đáy 24 cm² và chiều cao 9 cm. Thể tích hình chóp tam giác đều bằng bao nhiêu?|72 cm³|216 cm³|108 cm³|33 cm³|V = 24·9/3 = 72 cm³.
38|Diện tích xung quanh 45 cm², nửa chu vi đáy 9 cm. Trung đoạn dài bao nhiêu?|5 cm|4 cm|9 cm|15 cm|d = Sxq/p = 45/9 = 5 cm.
39|Hình chóp tứ giác đều có bao nhiêu mặt, tính cả đáy?|5|4|6|8|Bốn mặt tam giác bên và một đáy hình vuông.
39|Cạnh đáy 6 cm, trung đoạn 5 cm. Diện tích xung quanh bằng bao nhiêu?|60 cm²|30 cm²|120 cm²|36 cm²|Nửa chu vi đáy bằng 12 cm. Sxq = 12·5 = 60 cm².
39|Cạnh đáy 9 cm và chiều cao 4 cm. Thể tích bằng bao nhiêu?|108 cm³|324 cm³|36 cm³|144 cm³|Đáy vuông có diện tích 81 cm². V = 81·4/3.
39|Đáy vuông có cạnh 8 cm. Diện tích xung quanh 96 cm². Trung đoạn dài bao nhiêu?|6 cm|3 cm|8 cm|12 cm|Nửa chu vi đáy là 16 cm. Trung đoạn bằng 96/16.
39|Thể tích 100 cm³ và đáy vuông cạnh 5 cm. Chiều cao bằng bao nhiêu?|12 cm|4 cm|8 cm|20 cm|h = 3V/Sđáy = 300/25 = 12 cm.
`;

export const questions = bank.trim().split('\n').map((line, index) => {
  const [lesson, prompt, correct, first, second, third, explanation] = line.split('|').map(part => part.trim());
  return { id: index + 1, lesson: Number(lesson), prompt, correct, options: [correct, first, second, third], explanation };
});
