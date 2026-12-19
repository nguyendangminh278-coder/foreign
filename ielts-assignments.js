// Curated practice sets. No personal schedule, answers or account identifiers here.
(() => {
  "use strict";
  const listening = [
    "Giấc ngủ và khả năng tập trung","Nghiên cứu thông báo ở trường và phục hồi đất than bùn",
    "Lãng phí thức ăn và ong đô thị","Lịch sử điện ảnh và sản xuất bần","Chọn chỗ ngồi và thiết kế cầu đi bộ",
    "Nghiên cứu thử nghiệm và kho tư liệu cộng đồng","Nhận xét chéo và vườn mưa","Phòng tự học và bảo tồn hạt giống",
    "Biển chỉ dẫn và rái cá biển","Bao bì bảo vệ và vật liệu tự nhiên","Trang phục sân khấu và ô nhiễm ánh sáng",
    "Khảo sát và sức khỏe đất","Thiết kế web và phục hồi cồn cát","Thực địa và dự báo thời tiết",
    "Lịch sử truyền miệng và vòng tuổi cây","Quy trình nghiên cứu và cỏ biển","Khách bảo tàng và nhiệt đô thị",
    "Tạp chí sinh viên và ảnh tư liệu","Không gian tự học và bảo quản thực phẩm","Truyền thông sự kiện và hải ly",
    "Lựa chọn bao bì và tái sử dụng công trình","Học qua video và ngân hàng hạt giống","Cố vấn sinh viên và khí hậu",
    "Thực tập khách sạn và loài dơi","Ứng dụng đồ ăn và lịch sử xe đạp","Dự án dịch thuật và tái chế thủy tinh",
    "Thiết kế sản phẩm và núi lửa"
  ];
  const camReading = ["Bảo tồn chim và giao thông đô thị","Hải ly và tàu đêm","Cây cổ thụ và nước từ mây",
    "Hàu và chiếu sáng đô thị","Ngũ cốc và sông đô thị","Nông nghiệp đô thị và sự tập trung",
    "Năng lượng từ rác và văn phòng mở","Khí cầu và bảng xếp hạng","Gỗ xây dựng và nhãn tự nhiên","Bướm di cư và lựa chọn"];
  const upReading = ["Trí tưởng tượng","Sinh vật biển","Việc học","Phát hiện bệnh","Núi lửa","Xã hội Mỹ","Vi khuẩn","Học ngoại ngữ"];
  const passages = ["Biểu tình ở Pháp","Ve ký sinh","Màng tế bào","Du lịch đảo","Cá heo","Trẻ nhỏ và robot",
    "Tái tạo sinh học","Gia đình và sự nghiệp","Rủi ro của AI"];
  // Full tests and focused sessions use disjoint material. Each review reuses the last assignment.
  function listen(n,short){
    const id=n%listening.length+1;
    return {name:"CAM IELTS · Listening "+id,topic:listening[id-1],scope:short?"Part 3–4 · câu 21–40":"Part 1–4 · 40 câu",
      url:"https://cam-ielts.com/ielts-listening-practice-test-"+id+"/",review:"Sau khi nộp, mở Audioscript và Answers. Nghe lại câu sai trước khi đọc lời thoại."};
  }
  function read(n,short){
    if(!short && n<10)return {name:"CAM IELTS · Reading "+(n+1),topic:camReading[n],scope:"Academic · 40 câu",
      url:"https://cam-ielts.com/ielts-academic-reading-test-"+(n+1)+"-with-answers/",review:"Đối chiếu đáp án và tìm câu làm bằng chứng trong bài."};
    const id=short?9+Math.floor(n%9/3):1+(n-10)%8, part=short?1+n%3:1;
    return {name:"IELTS-up · Reading "+id,topic:short?passages[n%9]:upReading[id-1],
      scope:short?"Passage "+part+" · 20 phút":"Academic · làm tiếp cả 3 phần",
      url:"https://www.ielts-up.com/reading/academic-reading-sample-"+id+"."+part+".html",
      review:"Chọn Check ở cuối từng phần và tìm bằng chứng cho đáp án."};
  }
  // Original prompts, ordered in sets of three: two essays and a weekend test.
  const essays=[
    ["AI trong giáo dục","Some people believe students should be taught to use artificial intelligence in school. Others think it prevents them from learning to think independently. Discuss both views and give your own opinion."],
    ["Kỹ năng thực hành","Schools should spend less time on academic subjects and more time teaching practical skills such as managing money. To what extent do you agree or disagree?"],
    ["Học trực tuyến","More universities now offer complete degree programmes online. Do the advantages for students outweigh the disadvantages?"],
    ["Làm việc từ xa","Working from home has become common in some industries. How does this affect city centres? How could cities adapt to this change?"],
    ["Tự động hóa","Some people think employers should pay to retrain workers whose jobs are replaced by machines. Others say this is the government's responsibility. Discuss both views and give your own opinion."],
    ["Tuần làm việc ngắn","All employees should be able to work four days a week without a reduction in pay. To what extent do you agree or disagree?"],
    ["Sức khỏe dự phòng","Governments should spend more on preventing illness than on treating people who are already ill. To what extent do you agree or disagree?"],
    ["Giấc ngủ","Many young adults regularly get less sleep than they need. Why is this happening? What could schools and employers do to help?"],
    ["Thể thao cộng đồng","Some cities invest in stadiums for major events while others build local sports facilities. Discuss both approaches and give your own opinion."],
    ["Rác điện tử","People often replace electronic devices that still work. What problems does this cause and how could the useful life of these products be extended?"],
    ["Năng lượng sạch","Some people think higher energy prices are the best way to reduce household consumption. To what extent do you agree or disagree?"],
    ["Bao bì","Some believe manufacturers should reduce packaging, while others say consumers should avoid heavily packaged goods. Discuss both views and give your own opinion."],
    ["Giao thông công cộng","Some cities have made public transport free for all residents. Do the benefits of this policy outweigh its costs?"],
    ["Nhà ở","Young adults increasingly find it difficult to afford housing near their workplaces. What are the causes and what measures could help?"],
    ["Không gian xanh","Urban land should be used for parks rather than additional parking spaces. To what extent do you agree or disagree?"],
    ["Du lịch đại chúng","Popular destinations sometimes receive more visitors than local services can support. What problems arise and how could these be addressed?"],
    ["Di sản văn hóa","Some people believe museums should focus on local history. Others favour collections from around the world. Discuss both views and give your own opinion."],
    ["Du lịch sinh thái","More remote natural areas are opening to tourism. Do the advantages for local communities outweigh the disadvantages?"],
    ["Tin tức trên mạng","Many young people rely on short videos for news. Why is this popular and what effects might it have on their understanding of current events?"],
    ["Quảng cáo","Advertising aimed at children should be banned. To what extent do you agree or disagree?"],
    ["Quyền riêng tư","Many people share personal data in exchange for free online services. Do the benefits outweigh the risks?"],
    ["Dân số già","In many countries people are living longer. What challenges does this create for families and how can governments support them?"],
    ["Gia đình nhiều thế hệ","In some countries more adults live with their parents after starting work. Is this a positive or negative development?"],
    ["Hoạt động cộng đồng","Some people think community service should be compulsory for teenagers. Others believe it should be voluntary. Discuss both views and give your own opinion."],
    ["Đào tạo nghề","Governments should encourage more school leavers to enter vocational training rather than university. To what extent do you agree or disagree?"],
    ["Chảy máu chất xám","Many qualified professionals move from rural areas to large cities. Why does this happen and how can smaller communities retain skilled workers?"],
    ["Nghiên cứu khoa học","Some argue that public funding should support only research with immediate practical benefits. Others support research without an obvious application. Discuss both views and give your own opinion."]
  ];
  // Simulated data for Task 1. Map cells are laid out north to south.
  const figures=[
    ["Students using online learning weekly (%)","Year|Primary|Secondary|University","2015|12|25|42","2020|44|66|88","2025|39|72|93"],
    ["How a library lends digital books","process","Member signs in|Title selected|Licence checked|Book downloaded|Loan lasts 14 days|Access expires|Licence released"],
    ["Annual spending per student ($)","College|Tuition|Rent|Books","A|4800|3200|460","B|6200|2700|340","C|3900|4500|550"],
    ["Employees working remotely at least once a week (%)","Year|Finance|Retail|IT","2015|11|4|25","2020|65|14|82","2025|54|9|78"],
    ["Office floor plan","map","2010|Storage|Manager|Meeting room|Desks|Desks|Kitchen|Lift|Entrance|Reception","2025|Studio|Desks|Meeting room|Desks|Lounge|Kitchen|Lift|Entrance|Café"],
    ["Average working hours per week","Year|Country A|Country B|Country C","2000|45|38|35","2010|42|39|34","2020|36|40|33"],
    ["Adults meeting exercise guidelines (%)","Age|2005|2015|2025","18–29|64|60|58","30–49|41|50|54","50–69|28|39|55","70+|12|20|26"],
    ["How a city bike rental service operates","process","Scan bike code|Payment authorised|Lock opens|Ride|Return to a station|Lock closes|Fee calculated"],
    ["Visits to local sports facilities (thousands)","Facility|2010|2020|2025","Pool|48|37|55","Gym|24|61|85","Tennis courts|32|28|24"],
    ["Household waste recycled (%)","Material|2005|2015|2025","Glass|38|54|72","Paper|65|68|70","Plastic|10|19|34"],
    ["How glass bottles are recycled","process","Collection|Colour sorting|Washing|Crushing|Melting at 1,500°C|Moulding|Cooling|New bottles"],
    ["Electricity generation by source (%)","Year|Coal|Gas|Solar|Other","2005|55|30|2|13","2015|38|34|12|16","2025|19|31|34|16"],
    ["Main mode of travel to work (%)","City|Car|Bus|Rail|Bike","Easton|52|21|18|9","Hillford|29|32|30|9","Westbay|33|22|17|28"],
    ["Town centre","map","2000|Park|Car park|Library|Shops|Road|Offices|Bus stop|Road|Bank","2025|Park|Park|Library|Shops|Walkway|Flats|Bus station|Walkway|Café"],
    ["Average monthly rent ($)","Year|Centre|Suburbs|Rural","2010|820|650|490","2015|960|660|480","2020|1250|820|510","2025|1440|1100|630"],
    ["International tourist arrivals (millions)","Region|2015|2020|2025","Coast|5.2|1.1|6.4","Mountains|2.8|1.3|5.9","Cities|7.1|2.2|6.8"],
    ["Museum visitor facilities","map","1995|Gallery|Garden|Storage|Hall|Hall|Office|Tickets|Entrance|Shop","2025|Gallery|Garden|Gallery|Hall|Café|Studio|Lockers|Entrance|Shop"],
    ["Tourist spending per day ($)","Group|Hotel|Meals|Activities","Families|145|72|65","Couples|120|63|80","Solo|65|28|45"],
    ["Main source of news (%)","Year|TV|Print|Online|Radio","2005|52|28|5|15","2015|42|16|32|10","2025|24|6|64|6"],
    ["How a podcast is produced","process","Topic selected|Research|Script written|Recording|Editing|Quality check|Publishing"],
    ["Daily screen time (minutes)","Age|Phone|Computer|TV","16–24|192|96|32","25–44|130|155|61","45–64|82|118|119","65+|44|32|182"],
    ["Population aged 65 and over (%)","Year|Japan|Canada|Brazil","2000|17|13|5","2020|28|18|10","2040 forecast|35|24|18"],
    ["Community centre","map","2010|Office|Hall|Hall|Garden|Lawn|Gym|Parking|Entrance|Parking","2025|Clinic|Hall|Hall|Garden|Play area|Gym|Café|Entrance|Parking"],
    ["Volunteer hours per month","Age|2010|2025","16–24|4|9","25–44|6|5","45–64|8|8","65+|9|14"],
    ["School leavers by next destination (%)","Year|University|Training|Work|Other","2005|35|20|40|5","2015|48|21|24|7","2025|46|34|16|4"],
    ["How rainwater is prepared for domestic use","process","Roof collects rain|Gutter|Leaf screen|Storage tank|Sand filter|UV treatment|Household taps"],
    ["Research spending (million dollars)","Sector|2015|2020|2025","Health|250|340|425","Energy|120|220|470","Transport|210|190|180"]
  ];
  const speaking=[
    [0,33,49,35,47],[26,28,3,24,46],[20,16,9,5,29],[36,30,26,18,40],
    [21,3,17,2,38],[17,22,12,1,16],[13,10,28,14,23],[34,8,22,19,35],
    [4,29,5,23,36],[31,25,43,37,50],[0,17,20,1,19]
  ];
  const focus=[
    "Giáo dục và AI","Việc làm và tự động hóa","Sức khỏe và thể thao","Môi trường và tiêu dùng",
    "Giao thông và đô thị","Du lịch và văn hóa","Truyền thông và quảng cáo","Gia đình và lễ hội",
    "Dân số và cộng đồng","Học nghề và nghiên cứu","Ôn đề cũ, nói tự nhiên"
  ];
  function assign(tasks,bank){
    let l=0,r=0,passage=0,w1=0,w2=0,lastListen,lastRead,lastEssay,lastVisual,lastWritten,lastCue;
    return tasks.map(t=>{
      const week=Math.floor(t.day/7),day=t.day%7;
      const a={};
      if(!t.minutes)return a;
      switch(t.code){
        case "L01":
          lastListen=listen(l++,/part 3\s*\/\s*4/i.test(t.title));
          a.paper=lastListen;break;
        case "L02": a.paper=lastListen;a.review=true;break;
        case "R01":
          lastRead=/inference|timed passage/i.test(t.title+" "+t.goal)?read(passage++,true):read(r++,false);
          a.paper=lastRead;break;
        case "R02":case "R03":a.paper=lastRead;a.review=true;break;
        case "M02":a.retest=[lastListen,lastRead].filter(Boolean);break;
        case "W01":{
          const i=(Math.floor(w1/2)*3+w1%2)%figures.length;
          w1++;
          lastVisual={part:1,data:figures[i],id:t.id};
          lastWritten=a.writing=[lastVisual];break;
        }
        case "W02":{
          const i=w2++%essays.length;
          lastEssay={part:2,data:essays[i],id:t.id};
          a.writing=[lastEssay];
          if(/Task\s*1\s*\+\s*2/i.test(t.title)||/Task\s*1.*Task\s*2/i.test(t.goal)){
            lastVisual={part:1,data:figures[i],id:t.id};
            a.writing.unshift(lastVisual);
          }
          lastWritten=a.writing;break;
        }
        case "W03":{
          const original=day===1||day===4?lastEssay:day===3?lastVisual:lastWritten?.at(-1);
          if(original){a.writing=[original];a.review=true;}
          break;
        }
        case "S01":{
          if(!bank)break;
          const row=speaking[week%speaking.length];
          const light=/nhẹ|tự nhiên/i.test(t.title);
          const part=light?1:/Part 3/i.test(t.title)?3:/Part 2/i.test(t.title)||day===6?2:1;
          const index=part===1?(light?t.day%bank.topics.length:row[day===5?3:day===1?1:0])
            :part===3?(lastCue??row[2]):row[day===6?4:2];
          if(part===2)lastCue=index;
          const entry=(part===1?bank.topics:bank.cards)[index];
          if(entry)a.speak={part,index,title:part===3?entry.questions[0]:entry.title};
          break;
        }
      }
      return a;
    });
  }
  function words(value){return value.trim().split(/\s+/).filter(Boolean).length;}
  const api={assign,focus,words};
  if(typeof module!=="undefined" && module.exports)module.exports=api;
  else window.IeltsAssignments=api;
})();
