(() => {
  "use strict";
  const names = "ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN ELEVEN TWELVE THIRTEEN FOURTEEN FIFTEEN SIXTEEN".split(" ");
  // Each tuple: topic (SC2 uses SGK), prompt, romanization, meaning, then a model response.
  const scripts = [
    ["Chào hỏi","이름이 뭐예요?","Ireumi mwoyeyo?","Bạn tên là gì?","저는 민수예요.","Jeoneun Minsuyeyo.","Tôi là Minsu."],
    ["Gia đình và nghề nghiệp","어머니는 무슨 일을 하세요?","Eomeonineun museun ireul haseyo?","Mẹ bạn làm nghề gì?","우리 엄마는 선생님이에요.","Uri eommaneun seonsaengnimieyo.","Mẹ tôi là giáo viên."],
    ["Đồ vật và sở hữu","이 가방은 누구 거예요?","I gabangeun nugu geoyeyo?","Cặp này của ai?","제 거예요.","Je geoyeyo.","Là của tôi."],
    ["Vườn rau","텃밭에 뭐가 많아요?","Teotbate mwoga manayo?","Trong vườn rau có nhiều gì?","토마토가 많아요.","Tomatoga manayo.","Có nhiều cà chua."],
    ["Hoạt động hằng ngày","공원에서 뭐 해요?","Gongwoneseo mwo haeyo?","Bạn làm gì ở công viên?","공원에서 자전거를 타요.","Gongwoneseo jajeongeoreul tayo.","Tôi đạp xe ở công viên."],
    ["Vị trí","책이 어디에 있어요?","Chaegi eodie isseoyo?","Sách ở đâu?","책상 위에 있어요.","Chaeksang wie isseoyo.","Ở trên bàn học."],
    ["Lịch hằng tuần","토요일에 어디에 가요?","Toyoire eodie gayo?","Thứ Bảy bạn đi đâu?","도서관에 가요.","Doseogwane gayo.","Tôi đến thư viện."],
    ["Tiệc sinh nhật","생일 파티에 누가 올 거예요?","Saengil patie nuga ol geoyeyo?","Ai sẽ đến bữa tiệc sinh nhật?","친구들이 올 거예요.","Chingudeuri ol geoyeyo.","Các bạn của tôi sẽ đến."],
    ["Chuyến đi đã qua","어제 누구하고 동물원에 갔어요?","Eoje nuguhago dongmurwone gasseoyo?","Hôm qua bạn đến sở thú cùng ai?","가족하고 갔어요.","Gajokago gasseoyo.","Tôi đi cùng gia đình."],
    ["Thời tiết","지금 날씨가 어때요?","Jigeum nalssiga eottaeyo?","Bây giờ thời tiết thế nào?","지금 비가 오고 있어요.","Jigeum biga ogo isseoyo.","Trời đang mưa."],
    ["Trò chuyện thân mật","어제 뭐 했어?","Eoje mwo haesseo?","Hôm qua cậu làm gì?","엄마하고 배드민턴을 쳤어.","Eommahago baedeuminteoneul chyeosseo.","Tớ chơi cầu lông với mẹ."],
    ["Gọi món","뭐 먹고 싶어요?","Mwo meokgo sipeoyo?","Bạn muốn ăn gì?","떡볶이를 먹고 싶어요.","Tteokbokkireul meokgo sipeoyo.","Tôi muốn ăn bánh gạo cay."],
    ["Rủ bạn đi chơi","우리 같이 뭐 할까?","Uri gachi mwo halkka?","Chúng mình làm gì cùng nhau nhỉ?","같이 영화를 보자!","Gachi yeonghwareul boja!","Cùng xem phim nhé!"],
    ["Nhắc nhở","게임을 더 해도 돼?","Geimeul deo haedo dwae?","Tớ chơi game thêm được không?","게임을 너무 많이 하지 마.","Geimeul neomu mani haji ma.","Đừng chơi game nhiều quá."],
    ["Lựa chọn cuối tuần","주말에 뭐 볼 거야?","Jumare mwo bol geoya?","Cuối tuần cậu sẽ xem gì?","발레나 뮤지컬을 볼 거야.","Ballena myujikeoreul bol geoya.","Tớ sẽ xem ba lê hoặc nhạc kịch."],
    ["Dự định du lịch","방학에 어디에 가려고 해요?","Banghage eodie garyeogo haeyo?","Kỳ nghỉ bạn định đi đâu?","한국에 가려고 해요.","Hanguge garyeogo haeyo.","Tôi định đến Hàn Quốc."],
    [null,"할머니는 어디에 사세요?","Halmeonineun eodie saseyo?","Bà bạn sống ở đâu?","할머니는 서울에 사세요.","Halmeonineun Seoure saseyo.","Bà tôi sống ở Seoul."],
    [null,"동네에 뭐가 있습니까?","Dongnee mwoga itseumnikka?","Khu phố của bạn có gì?","우리 동네에는 공원이 있습니다.","Uri dongneeneun gongwoni itseumnida.","Khu phố tôi có công viên."],
    [null,"왜 늦었어?","Wae neujeosseo?","Sao cậu đến muộn?","버스를 못 타서 늦었어. 미안해.","Beoseureul mot taseo neujeosseo. Mianhae.","Tớ đến muộn vì lỡ xe buýt. Xin lỗi nhé."],
    [null,"토끼는 어디에 갔어요?","Tokkineun eodie gasseoyo?","Thỏ đã đi đâu?","당근을 찾으러 숲에 갔어요.","Danggeuneul chajeureo supe gasseoyo.","Thỏ vào rừng để tìm cà rốt."],
    [null,"한국어 공부는 어때요?","Hangugeo gongbuneun eottaeyo?","Học tiếng Hàn thế nào?","어렵지만 재미있어요.","Eoryeopjiman jaemiisseoyo.","Khó nhưng thú vị."],
    [null,"추석에 뭘 만들어요?","Chuseoge mwol mandeureoyo?","Dịp Chuseok bạn làm món gì?","가족과 함께 송편을 만들어요.","Gajokgwa hamkke songpyeoneul mandeureoyo.","Tôi làm bánh songpyeon cùng gia đình."],
    [null,"밥을 먹고 나서 뭘 해야 해요?","Babeul meokgo naseo mwol haeya haeyo?","Ăn xong bạn phải làm gì?","이를 잘 닦아야 해요.","Ireul jal dakkaya haeyo.","Phải đánh răng thật kỹ."],
    [null,"무슨 운동을 할 수 있어요?","Museun undongeul hal su isseoyo?","Bạn chơi được môn thể thao nào?","수영을 할 수 있어요.","Suyeongeul hal su isseoyo.","Tôi biết bơi."],
    [null,"어떤 색을 좋아해요?","Eotteon saegeul joahaeyo?","Bạn thích màu nào?","저는 파란색을 좋아해요.","Jeoneun paransaegeul joahaeyo.","Tôi thích màu xanh dương."],
    [null,"내일부터 뭘 할 거예요?","Naeilbuteo mwol hal geoyeyo?","Từ ngày mai bạn sẽ làm gì?","아침에 일찍 일어날게요.","Achime iljjik ireonalgeyo.","Tôi hứa sẽ dậy sớm vào buổi sáng."],
    [null,"한국 음식 중에서 뭐가 제일 맛있어요?","Hanguk eumsik jungeseo mwoga jeil masisseoyo?","Trong các món Hàn, món nào ngon nhất?","불고기가 제일 맛있어요.","Bulgogiga jeil masisseoyo.","Thịt bò nướng là ngon nhất."],
    [null,"무슨 일이에요?","Museun irieyo?","Có chuyện gì vậy?","늑대가 나타났어요! 도와주세요!","Neukdaega natanasseoyo! Dowajuseyo!","Sói xuất hiện rồi! Cứu tôi với!"],
    [null,"할머니께 뭘 드릴 거예요?","Halmeonikke mwol deuril geoyeyo?","Bạn sẽ tặng bà gì?","스웨터를 드리면 좋아하실 것 같아요.","Seuweteoreul deurimyeon joahasil geot gatayo.","Tôi nghĩ bà sẽ thích nếu được tặng áo len."],
    [null,"발표가 걱정돼. 어떻게 하지?","Balpyoga geokjeongdwae. Eotteoke haji?","Tớ lo về bài thuyết trình. Làm sao đây?","발표 전에 연습을 해 봐.","Balpyo jeone yeonseubeul hae bwa.","Thử tập trước khi thuyết trình đi."],
    [null,"경복궁에 가 본 적이 있어요?","Gyeongbokgunge ga bon jeogi isseoyo?","Bạn đã từng đến cung Gyeongbok chưa?","네, 한 번 가 봤어요.","Ne, han beon ga bwasseoyo.","Rồi, tôi đã đến một lần."],
    [null,"한국어를 배운 지 얼마나 됐어요?","Hangugeoreul baeun ji eolmana dwaesseoyo?","Bạn học tiếng Hàn được bao lâu rồi?","한국어를 배운 지 일 년 됐어요.","Hangugeoreul baeun ji il nyeon dwaesseoyo.","Tôi học tiếng Hàn được một năm rồi."],
  ];
  window.KOREAN_SPEAKING = scripts.map(([topic, q, qr, qv, a, ar, av], i) => {
    const number = i % 16 + 1;
    const level = i < 16 ? "SC1" : "SC2";
    const lesson = i < 16 ? window["KOREAN_LESSON_" + names[i]] : window.KOREAN_SC2.units[number-1];
    const words = lesson.vocabulary || lesson.actions || lesson.vocabularyGroups.flatMap(g => g.words);
    const grammar = lesson.grammar || lesson.patterns || lesson.grammarExamples;
    return {
      id:level + "-" + number, level, number, topic:topic || lesson.topic,
      question:{text:q,romanization:qr,meaning:qv}, sample:{text:a,romanization:ar,meaning:av},
      words:words.filter(w=>w?.text && w.meaning),
      grammar: (Array.isArray(grammar) ? grammar : Object.values(grammar || {}))
        .map(g=>typeof g === "string" ? g : g.formula || g.marker || g.title || g.text).filter(Boolean),
      goal: typeof lesson.speaking === "string" ? lesson.speaking : lesson.meaning || topic,
    };
  });
})();
