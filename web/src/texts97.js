// 슬기샘(학생회관 지하 1층의 구내서점, studenthall.js)의 수업 교재 (고증 3.3.2): 그 무렵 연세대 자료에 수업과 함께
// 적힌 책만. 시험: test/books97.test.js
//
// 어느 책이 슬기샘에 놓였는지를 말하는 자료는 없다. 1997년 학과 · 교수 홈페이지의 강의 계획서(웨이백 저장본)와 연세춘추에
// 「이 수업의 교재」로 적힌 책을 「그해 구내서점에 있었을 책」으로 놓는다. 1997년 자료가 없는 수업(경제원론 · 일반물리학 ·
// 미적분학 등)의 교재는 짐작으로 채우지 않는다.
//
// 한 권: id, t 제목, alt 부제 · 판, by 지은이 · 옮긴이(자료에 적힌 이름에 서지의 이름을 채움), pub 출판사, won 값(1997년 값이
// 적힌 자료가 없어 모두 null), course 수업 이름(자료에 적힌 대로), col 연 곳 · 학기, src 근거(무엇을 언제 저장 · 발행한 것),
// say 한 줄 소개, c 표지 그림의 주소 · ed 그 표지의 판(books97.js 와 같은 규칙: 1997년이나 그 전에 나온 판만)
// sure: 'y' 1997년 신촌캠퍼스 자료에 책과 수업이 함께 / 'n' 1998 ~ 1999년 자료나 1997년 원주캠퍼스 기사(그 무렵)
export const TEXTS = [
  // ---- 신입생이 등록 때 한꺼번에 사던 책 (연세춘추 1997-04-14 1면, 1999-03-08 「신입생 교과서 강제구입을 둘러싼 논란」)
  { id: 'campuslife', t: '보람있는 대학생활', by: '연세대학교 교양교육위원회 엮음', pub: '연세대학교 출판부', won: null, sure: 'n',
    course: '신입생 공통', col: '등록금에 넣어 한꺼번에 삼', src: '연세춘추 1999년 3월 8일 「신입생 교과서 강제구입을 둘러싼 논란」',
    say: '1994년부터 신입생이 등록금과 함께 사던 책. 기사는 연세대생이 「공통적으로 갖고 있는 책」으로 꼽았어요.' },
  { id: 'mce', t: 'Modern College English', alt: 'Ⅰ · Ⅱ', by: '연세대학교 영어교재편찬위원회 엮음', pub: '연세대학교 출판부', won: null, sure: 'n',
    course: '교양영어', col: '신입생이 한꺼번에 삼', src: '연세춘추 1997년 4월 14일 1면(원주캠퍼스), 1999년 3월 8일 기사',
    say: '신입생이 한꺼번에 사던 교양영어 교재. 1997년 4월 원주캠퍼스에서는 수업에 쓰이지 않는다며 반납 운동이 있었어요.' },
  { id: 'writing', t: '글쓰기와 삶', by: '연세대학교 국어교육위원회 엮음', pub: '연세대학교 출판부', won: null, sure: 'n',
    course: '교양국어 (글과 삶 · 말과 삶)', col: '신입생이 한꺼번에 삼', src: '연세춘추 1999년 3월 8일 「신입생 교과서 강제구입을 둘러싼 논란」',
    say: '1992년에 나온 교양국어 교재. 1999년 기사는 실제 수업에서는 거의 쓰이지 않는다고 적었어요.' },

  // ---- 교양 (심리학과 서버 psylab.yonsei.ac.kr 의 강의 계획서)
  { id: 'psych', t: '인간행동의 이해', alt: '심리학', by: '최정훈 · 이훈구 · 한종철 · 윤진 · 정찬섭 · 오경자 지음', pub: '법문사', won: null, sure: 'y',
    course: '인간 행동의 심리적 이해', col: '교양 · 1997년 1학기', src: '심리학과 홈페이지의 강의 계획표(문성원, 1997년 6월 저장)',
    say: '화 · 목요일 교양 수업의 심리학 개론서. 계획표에는 「기존의 개론책이면 아무것이나 됨」이라고도 적혀 있어요.' },
  { id: 'youth', t: '청년기 갈등과 자기이해', by: '김애순 · 윤진 지음', pub: '중앙적성출판사', won: null, sure: 'y',
    course: '청년기의 갈등과 자기이해', col: '교양 · 1997년 2학기', src: '심리학과 홈페이지의 수업 계획서(박윤창, 1998년 2월 저장)',
    say: '1997년 4월에 나온 책. 월수금 2교시 경영원 강당 수업의 교재예요.' },
  { id: 'competence', t: '유능감을 키우는 교실', alt: '무기력의 심리학', by: '하타노 기요고 외 지음', pub: '정민사', won: null, sure: 'y',
    course: '청년기의 갈등과 자기이해 · 독후감 도서', col: '교양 · 1997년 2학기', src: '심리학과 홈페이지의 수업 계획서(박윤창, 1998년 2월 저장)',
    say: '강사가 고른 독후감 도서 세 권 가운데 첫째. 9월 29일까지 읽고 독후감을 내야 했어요.',
    c: 'https://image.aladin.co.kr/product/11/29/cover200/8986963361_2.jpg', ed: '정민사 1996년 9월' },

  // ---- 상경대학 (상경대 서버 base.yonsei.ac.kr 의 강의 계획표, 1997년 11월 저장)
  { id: 'kgrowth', t: '한국기업의 성장전략과 경영구조', by: '정구현 지음', pub: '대한상공회의소', won: null, sure: 'y',
    course: '경영정책', col: '상경대학 · 1997년 1학기', src: '상경대학 홈페이지의 강의계획표(정구현, 1997년 11월 저장)',
    say: '수업을 맡은 정구현 교수가 1987년에 쓴 책. 주교재 두 권 가운데 하나예요.' },
  { id: 'strat', t: '무한계시대의 전략경영', by: '이학종 지음', pub: '박영사', won: null, sure: 'y',
    course: '경영정책', col: '상경대학 · 1997년 1학기', src: '상경대학 홈페이지의 강의계획표(정구현, 1997년 11월 저장)',
    say: '1997년 1월에 나온 책. 주별 계획에 이 책의 2 · 5 · 13장이 적혀 있어요.',
    c: 'https://image.aladin.co.kr/product/12/76/cover200/8910303042_1.jpg', ed: '박영사 1997년 1월' },
  { id: 'intlbiz', t: '국제경영학', alt: '제3판', by: '정구현 지음', pub: '법문사', won: null, sure: 'y',
    course: '국제경영론', col: '상경대학 · 1997년 2학기', src: '상경대학 홈페이지의 강의계획표(정구현, 1997년 11월 저장)',
    say: '수업을 맡은 교수가 쓴 책의 1993년 제3판. 화 · 목요일 수업의 주교재예요.' },
  { id: 'corpfin', t: 'Fundamentals of Corporate Finance', alt: '3rd ed.', by: 'Ross · Westerfield · Jordan 지음', pub: 'Irwin', won: null, sure: 'y',
    course: '재무관리', col: '경영학과 · 1997년 가을', src: '상경대학 홈페이지의 강의 계획(정종락, 1997년 11월 저장)',
    say: '1995년에 나온 3판. 교수가 쓴 강의록과 함께 교재로 적혀 있어요.' },
  { id: 'invest', t: 'Investments', alt: '5th ed.', by: 'Sharpe · Alexander · Bailey 지음', pub: 'Prentice Hall', won: null, sure: 'y',
    course: '투자론', col: '경영학과 · 1997년 가을', src: '상경대학 홈페이지의 강의 계획(정종락, 1997년 11월 저장)',
    say: '1995년에 나온 5판. 계획에는 「Sharpe and Alexander, INVESTMENT」로 적혀 있어요.' },

  // ---- 공과대학 · 이과대학 (comsci.yonsei.ac.kr · dopey.yonsei.ac.kr · galaxy.yonsei.ac.kr)
  { id: 'ds', t: 'Fundamentals of Data Structures in C', by: 'Horowitz · Sahni · Anderson-Freed 지음', pub: 'Computer Science Press', won: null, sure: 'y',
    course: '데이타구조론', col: '컴퓨터과학과 · 1997년 1 · 2학기', src: '컴퓨터과학과 홈페이지의 수업 계획서(1997년 7월 · 1998년 2월 저장)',
    say: '기계전자공학부 2학년이 듣던 전공필수 과목의 교재. 1993년에 나온 원서예요.' },
  { id: 'cod', t: 'Computer Organization & Design', alt: 'The Hardware/Software Interface', by: 'Patterson · Hennessy 지음', pub: 'Morgan Kaufmann', won: null, sure: 'y',
    course: 'Computer Architecture (DP221)', col: '컴퓨터과학과 · 1997년 봄', src: '컴퓨터과학과 홈페이지의 과목 안내(한탁돈, 1997년 7월 저장)',
    say: '컴퓨터구조 수업의 교재로 적힌 1994년판.' },
  { id: 'logic', t: 'Contemporary Logic Design', by: 'Randy H. Katz 지음', pub: 'Benjamin/Cummings', won: null, sure: 'y',
    course: 'Digital Logic Design', col: '공과대학 · 1997년', src: 'Computer Systems Lab. 홈페이지의 학부 과목 안내(1997년 5월 · 7월 저장)',
    say: '공과대학 Computer Systems Lab.의 학부 과목 안내에 교재로 적힌 책.',
    c: 'https://image.aladin.co.kr/product/4653/70/cover200/0805327037_2.jpg', ed: 'Benjamin/Cummings 1993년 8월' },
  { id: 'compsys', t: 'Computer Systems', alt: 'Architecture, Organization, and Programming', by: 'Arthur B. Maccabe 지음', pub: 'Irwin', won: null, sure: 'y',
    course: 'Computer Architecture', col: '공과대학 · 1997년', src: 'Computer Systems Lab. 홈페이지의 학부 과목 안내(1997년 5월 · 7월 저장)',
    say: '같은 연구실의 Computer Architecture 과목 교재. 참고서로는 Patterson의 책을 들었어요.',
    c: 'https://image.aladin.co.kr/product/4506/17/cover200/0256114560_2.jpg', ed: 'Irwin 1993년 2월' },
  { id: 'asm', t: 'Computer Organization and Assembly Language Programming', alt: 'for IBM PCs and Compatibles', by: 'Michael Thorne 지음', pub: 'Benjamin/Cummings', won: null, sure: 'n',
    course: '컴퓨터 시스템 (DP131)', col: '기계전자공학부 · 1998년 1학기', src: '컴퓨터과학과 홈페이지의 과목 안내(김신덕, 1998년 5월 저장)',
    say: '컴퓨터 시스템 과목의 교재. 참고서로 Mano의 「Computer System Architecture」도 적혀 있어요.',
    c: 'https://image.aladin.co.kr/product/901/52/cover200/0805368795_1.jpg', ed: 'Benjamin/Cummings 1991년 6월 · 2판' },
  { id: 'astro', t: '천문학 및 천체물리학 서론', by: '자일릭 외 지음 · 유경로 외 옮김', pub: '대한교과서주식회사', won: null, sure: 'n',
    course: '천문학 및 천체물리학 (I)', col: '천문대기과학과 · 1998년 1학기', src: '천문대기과학과 홈페이지의 수업계획서(변용익, 1998년 4월 저장)',
    say: '수업계획서에 이 책을 「중심으로 엮음」이라고 적었어요. 1997년 2월에 완전개정판이 나왔어요.' },
];
