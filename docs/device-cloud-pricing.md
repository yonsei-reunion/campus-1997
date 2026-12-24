# 실제 폰 테스트 서비스 비교

BrowserStack 말고 명령줄에서 실제 폰을 자동으로 돌릴 수 있는 서비스와 요금을 조사한 기록입니다.
조사한 날은 2026-12-24 이고, 따로 적지 않은 값은 그날 각 서비스의 공식 페이지에서 읽었습니다.
가입하거나 돌려 본 서비스는 없습니다.

## 결론

**2027-04-15 부터 TestingBot 선불을 쓰기로 했습니다**(2026-12-24 결정). 그때까지는 BrowserStack Live 를 씁니다. 해지할 날과 순서는 `device-test` 스킬 「계정과 비밀」에 있습니다.

- **먼저 시험해 볼 곳은 TestingBot 선불입니다.** €60 에 1,000분이고 기한이 없습니다.
  - 한 번에 2분 안팎을 쓰는 지금의 `bs.mjs run` 이면 500번쯤입니다. BrowserStack Automate 의 폰 요금제는 연간 결제로도 월 $175 입니다.
  - 실제 아이폰의 Safari 와 실제 안드로이드 폰의 Chrome 을 WebDriver 로 여는 법이 문서에 있습니다. `bs.mjs` 도 WebDriver(HTTP)만 쓰므로 바꿀 곳이 적을 것으로 보입니다.
  - 무료 100분(카드 등록 없음, 28일)으로 먼저 확인할 수 있습니다. 다만 「모든 실제 기기」는 카드를 등록하는 7일 체험의 설명에만 있어, 무료 100분으로 아이폰이 열리는지는 해 봐야 압니다.
  - 유럽 데이터 센터의 폰이라 로딩 시간은 BrowserStack 값과 바로 비교할 수 없습니다.
- **날마다 오래 돌리면** TestingBot Automated Pro(시간 제한 없음, 연간 결제 월 €90)가 BrowserStack 의 절반쯤입니다.
- **AWS Device Farm** 은 처음 1,000분이 무료지만, 폰의 Safari · Chrome 을 여는 법을 문서에서 찾지 못했습니다.

## 이 게임에 필요한 것

이 게임은 앱이 아니라 웹 페이지라서, 앱 테스트만 되는 서비스는 쓸 수 없습니다.

- 실제 기기: 폰의 메모리 한도와 GPU 동작은 에뮬레이터 · 시뮬레이터로 재현되지 않습니다(`/device-test` 스킬).
- 아이폰의 Safari 와 안드로이드 폰의 Chrome 에서 주소를 열고, 페이지 안의 값을 읽고, 화면을 찍는 것
- 4 GB 아이폰(iPhone 12 · 13), 6 GB 아이폰(iPhone 15), Galaxy S23 처럼 지금 쓰는 기종

| 서비스 | 실제 폰의 브라우저에서 웹 페이지 열기 |
|---|---|
| BrowserStack | 됨. `bs.mjs` 로 쓰고 있음 |
| TestingBot | 됨. 문서에 Safari(iPhone) · Chrome(안드로이드) 예제가 있음. Automated 요금제와 선불 모두 실제 기기 포함 |
| TestMu AI(옛 LambdaTest) | 될 것으로 보임. 요금 페이지의 요약에서만 읽음 |
| TestMu AI Embody | AI 에이전트가 실제 폰을 보고 누름. 스크립트로 Safari 를 여는 법은 찾지 못함 |
| AWS Device Farm | Appium 으로 웹 앱을 시험한다고만 적혀 있음. Safari · Chrome 을 여는 법은 찾지 못함 |
| Sauce Labs | 읽은 문서에서는 확인하지 못함 |
| Firebase Test Lab | 문서에는 앱 테스트(XCTest, Instrumentation, Robo, Game Loop)만 있음 |
| Maestro Cloud | 에뮬레이터 · 시뮬레이터라 맞지 않음 |

## 요금

월 요금은 한 번에 하나씩 돌릴 때(동시 실행 1개)의 값입니다.

| 서비스 | 실제 폰 자동화 요금 | 시간 | 무료 |
|---|---|---|---|
| BrowserStack Automate 「Desktop & Mobile」 | 연간 결제 월 $175 | 제한 없음 | 체험분(2026-12-24 에 다 씀) |
| BrowserStack Freelancer | 월 $19, 연간 결제 월 $12.50 | 월 100분. Live 전용이라 `bs.mjs` 로는 못 씀 | |
| TestingBot 선불 | €60 | 1,000분, 기한 없음 | 100분 |
| TestingBot Automated | 월 €70, 연간 결제 월 €50 | 월 1,000분 | 100분 |
| TestingBot Automated Pro | 월 €120, 연간 결제 월 €90 | 제한 없음 | 100분 |
| AWS Device Farm 종량제 | 분당 $0.17 (시간당 $10.2) | 쓴 만큼 | 처음 1,000분 (기간 한정, 평소 250분) |
| AWS Device Farm 슬롯 | 월 $250 | 제한 없음 | |
| Firebase Test Lab | 시간당 $5 | 쓴 만큼 | 하루 30분 (Blaze 요금제) |
| TestMu AI 「Real Device Plus Automation Cloud」 | 월 $249, 연간 결제 월 $199 (※) | 확인 못 함 | 웹 자동화 100분(실제 폰이 들어가는지는 확인 못 함) |
| TestMu AI Embody Starter | 월 $9, 연간 결제 월 $7 | 월 1,000크레딧 = 실제 폰 125분 | 500크레딧 = 62분 |
| TestMu AI Embody Builder | 월 $49, 연간 결제 월 $39 | 월 5,500크레딧 = 실제 폰 687분 | |
| Sauce Labs 「Virtual & Real Devices」 | 월 $207 · $259, 연간 결제 월 $166 · $209 | 제한 없음 | 체험 |
| Maestro Cloud | 기기당 월 $250 | 제한 없음 | 로컬 실행은 무료 |

- (※) 연간 결제 값은 요금 페이지의 원문이 아니라 도구가 요약한 글에서 읽은 값입니다. 결제하기 전에 다시 봅니다.
- TestingBot 의 값은 부가세를 뺀 것입니다. 유럽 연합 밖의 고객에게는 부가세를 받지 않는다고 적혀 있습니다.
- Sauce Labs 에는 이름이 같은 요금제가 둘 있고, 어느 쪽이 웹이고 어느 쪽이 앱인지 페이지의 글로는 알 수 없었습니다.
- Embody 는 실제 폰에 1분에 8크레딧을 씁니다. 폰을 여럿이 나눠 써서 기다릴 수 있습니다.

### 한 번에 2분씩 돌릴 때의 값

위 요금을 나눈 계산입니다. 기기를 잡는 시간이나 분 단위 올림은 넣지 않았습니다.

| 서비스 | 1번 | 100번 |
|---|---|---|
| TestingBot 선불 | €0.12 | €12 (€60 묶음으로 삼) |
| AWS Device Farm 종량제 | $0.34 | $34 (무료 1,000분 안이면 0) |
| BrowserStack Automate | 월 요금에 포함 | 월 $175 |

## 명령줄 도구

아래 도구는 거의 앱 테스트용입니다. 웹 페이지는 `bs.mjs` 처럼 WebDriver 주소에 직접 요청하는 쪽이 맞습니다.

| 서비스 | 도구 | 하는 일 |
|---|---|---|
| BrowserStack | `browserstack app-automate` | 앱 올리기, Espresso · XCUITest 실행, 기기 목록 |
| TestingBot | `testingbot` (`npm install -g @testingbot/cli`) | Maestro · Espresso · XCUITest. 실제 기기는 `--real-device` |
| AWS Device Farm | `aws devicefarm` | 원격 세션을 열어 Appium 주소를 받음(한 세션 최대 150분) |
| Firebase Test Lab | `gcloud firebase test` | 안드로이드 · iOS 앱 테스트 |
| TestMu AI | `hyperexecute` | YAML 로 Appium · Espresso · Maestro · Playwright 실행 |
| TestMu AI Embody | Kane CLI, MCP 서버 | AI 에이전트가 폰을 조작 |
| Sauce Labs | `saucectl` | Espresso · XCUITest 등 |
| Maestro Cloud | `maestro cloud` | Maestro 시나리오 실행 |

## TestingBot 으로 옮긴다면

아직 해 보지 않았습니다. 무료 100분으로 아래를 먼저 확인합니다.

1. `bs.mjs` 의 `HUB` 를 `https://hub.testingbot.com/wd/hub` 로, 계정을 TestingBot 의 것으로 바꿉니다.
2. `bstack:options` 를 TestingBot 의 형식으로 바꿉니다. 문서의 예제는 `browserName: safari`, `deviceName: iPhone 17`, `tb:options` 의 `realDevice: true` 입니다.
3. `plan` · `devices` 명령은 BrowserStack 의 API 를 부르므로 따로 고칩니다.
4. 쓰려는 기기가 비어 있는지 [기기 목록](https://api.testingbot.com/v1/devices)(로그인 없이 열림)의 `available` 로 봅니다. 2026-12-24 의 목록은 59줄이고 다음이 있습니다.
   - 4 GB 아이폰: iPhone 11(iOS 14), 12(iOS 14.5), 13(iOS 18.5), SE 2022(iOS 17.5). 지금 측정하는 iPhone 13 의 iOS 17 은 없습니다.
   - 6 GB 아이폰: iPhone 15(iOS 26.6 · 27.2)
   - 안드로이드: Galaxy S23(Android 13). Galaxy M32 와 Moto G71 은 없습니다.
   - 같은 기종이 한두 대뿐이고, 볼 때 iPhone 15 와 SE 2022 는 비어 있지 않았습니다.
5. 같은 배포판을 두 서비스에서 번갈아 측정합니다. 기기와 망이 다르므로 지금까지의 BrowserStack 값과 바로 비교하지 않습니다.

## Firebase Test Lab 은 곧 끝남

2027-09-30 에 종료됩니다.
뒤를 잇는 Google Developer Device Platform 은 아직 프리뷰이고, 읽은 문서에는 요금이 없었습니다.

## 출처

- BrowserStack: [요금](https://www.browserstack.com/pricing), [CLI](https://www.browserstack.com/docs/app-automate/appium/browserstack-cli)
- TestingBot: [요금](https://testingbot.com/pricing), [폰 브라우저 자동화](https://testingbot.com/support/web-automate/mobile), [모바일 웹 테스트](https://testingbot.com/mobile-website-testing), [CLI](https://github.com/testingbot/testingbotctl)
- AWS Device Farm: [요금](https://aws.amazon.com/device-farm/pricing/), [Appium 주소](https://docs.aws.amazon.com/devicefarm/latest/developerguide/appium-endpoint.html), [웹 앱 테스트](https://docs.aws.amazon.com/devicefarm/latest/developerguide/test-types-web-app-tests.html), [CLI](https://docs.aws.amazon.com/cli/latest/reference/devicefarm/create-remote-access-session.html)
- Firebase Test Lab: [요금](https://firebase.google.com/docs/test-lab/usage-quotas-pricing), [종료 안내](https://firebase.google.com/docs/test-lab), [옮기는 법](https://docs.cloud.google.com/developer-device-platform/device-run/migrate), [뒤를 잇는 서비스의 요금 페이지](https://docs.cloud.google.com/developer-device-platform/pricing)
- TestMu AI: [요금](https://www.testmuai.com/pricing/), [Embody](https://www.testmuai.com/embody/), [HyperExecute](https://www.testmuai.com/support/docs/real-devices-integration-with-hyperexecute/)
- Sauce Labs: [요금](https://saucelabs.com/pricing), [saucectl](https://docs.saucelabs.com/dev/cli/saucectl/run/)
- Maestro: [요금](https://maestro.dev/pricing), [클라우드의 가상 기기](https://maestro.dev/insights/maestro-ci-cd-cloud-testing-integration)
