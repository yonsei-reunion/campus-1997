// 자료 출처 · 고마운 분들 · 제보: 첫 페이지(index.html 「게임 소개」 탭, ./#credits)와 게임의 창(play.html ?credits)이 같이
// 쓰는 글. 가져오는 것이 없어 첫 페이지도 이 파일만 읽는다. 바꿀 때는 여기 한 곳만.
export const CREDITS_HTML = `
<section class="report">
  <h3>현실과 다른 곳을 알려 주세요</h3>
  <p>1997년의 신촌 캠퍼스와 다른 건물 · 길 · 나무 · 간판이 보이면, 기억나는 모습이나 사진과 함께 알려 주세요. 하나씩 확인해서 고칩니다.</p>
  <ul>
    <li><b>게임 안 쪽지</b>: 다른 곳 앞에서 <span class="pc-only"><kbd>N</kbd> 키나 </span>「쪽지」 버튼으로 그 자리에 쪽지를 붙여 주세요</li>
    <li><b>GitHub 이슈</b>: <a href="https://github.com/yonsei-reunion/campus-1997/issues" target="_blank" rel="noopener">github.com/yonsei-reunion/campus-1997/issues</a></li>
    <li><b>메일</b>: <a href="mailto:benelog@gmail.com">benelog@gmail.com</a></li>
  </ul>
</section>
<section class="thanks">
  <h3>Thanks to</h3>
  <p>사진과 기억을 나눠 주신 <b>아카라카북클럽(ABC) 회원 여러분</b></p>
  <h3>Special Thanks to</h3>
  <p><b>이중윤</b></p>
</section>
<section>
  <h3>사진 · 기록</h3>
  <ul>
    <li>연세대학교 재상봉 25주년 기념문집 (2019 ~ 2026년), 2026년 문집 「응답하라 1997!」</li>
    <li>문집 사진의 출처: 연세대학교 기록관 · 연세동문회보 · 연세춘추 · 교육97 김연희 · 상경97 김태봉 동문</li>
    <li>1996 ~ 2000년의 연세대학교 홈페이지 사진 (인터넷 아카이브 웨이백 머신 저장본)</li>
    <li>연세춘추</li>
    <li>서울연구원 「사진으로 본 서울」 (공공누리 제1유형 · CC BY 4.0)</li>
    <li>Wikimedia Commons: 언더우드 동상 · 언더우드관 · 스팀슨관 · 아펜젤러관 · 연희관 사진 (퍼블릭 도메인 · CC BY · CC BY-SA)</li>
    <li>동문들이 보내 준 사진과 기억</li>
  </ul>
  <p class="note">사진은 동문회 비영리 용도로만 씁니다. 다시 쓰려면 원 출처의 허락을 받아야 합니다.</p>
</section>
<section>
  <h3>음악</h3>
  <ul>
    <li>응원 연습: 아카라카 구호와 연세대학교 응원가 (연세대학교 홈페이지의 구호 · 악보를 게임이 목소리와 기타 · 베이스 · 키보드 · 드럼으로 연주)</li>
  </ul>
</section>
<section>
  <h3>보며 측정만 한 자료</h3>
  <p class="note">건물 · 길 · 나무의 자리와 높이를 잴 때 보기만 했고, 원본은 게임 서버에 두지 않습니다.</p>
  <ul>
    <li>국토지리정보원 국토정보플랫폼: 1996 ~ 1999년 항공사진, 1:5,000 수치지형도</li>
    <li>카카오맵 로드뷰 · 스카이뷰 (2008 ~ 2011년 촬영분), 네이버 거리뷰 (2010년)</li>
  </ul>
</section>
<section>
  <h3>지도 · 지형</h3>
  <ul>
    <li>지도 데이터: © OpenStreetMap contributors (ODbL)</li>
    <li>고도: Copernicus DEM GLO-30 (© DLR e.V. 2010-2014, © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA)</li>
  </ul>
</section>
<section>
  <h3>3D 모형 · 텍스처 · 움직임</h3>
  <ul>
    <li>텍스처 · 하늘(HDRI) · 공중전화 · 잎과 꽃 스캔: <a href="https://polyhaven.com" target="_blank" rel="noopener">Poly Haven</a> (CC0)</li>
    <li>인물: Quaternius Ultimate Modular Men · Women, Universal Animation Library (CC0)</li>
    <li>언더우드 동상의 머리 · 손 바탕: Blender 재단 Human Base Meshes (CC0)</li>
    <li>걷기 · 서기 · 통화: The 100STYLE Dataset, Ian Mason (CC BY 4.0)</li>
    <li>걸음 · 대화 · 두리번: Open Motion Project, ACCAD / The Ohio State University (CC BY 3.0)</li>
    <li>걸음 · 뛰기: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217)</li>
    <li>분수 물결: Ultra Water (MIT)</li>
    <li>글꼴: Noto Sans KR · Jua · Do Hyeon (SIL OFL)</li>
    <li>3D 엔진: three.js (MIT)</li>
    <li>캠퍼스 쪽지 저장소: DoltHub benelog/yonsei-1997</li>
  </ul>
  <p class="note">파일마다의 출처와 고증 기록은 <a href="https://github.com/yonsei-reunion/campus-1997" target="_blank" rel="noopener">GitHub 저장소</a>의 README 「출처 · 라이선스」와 reference/ 폴더에 있습니다.</p>
</section>
`;

// el 안에 넣는다
export function mountCredits(el) { if (el) el.innerHTML = CREDITS_HTML; }
