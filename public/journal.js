import {clearModes,coastStops,fishSpecies,secrets,cafeMenu,vehicles,wardrobe} from './world.js';

export const countBits=value=>(value??0).toString(2).replaceAll('0','').length;
export const raceTime=ms=>Number.isFinite(ms)&&ms>0?(ms/1000).toFixed(2)+'초':'—';

export function bestSplits(profile){
  try {
    const parsed=JSON.parse(profile.race_splits??'[]');
    return Array.isArray(parsed)&&parsed.every(value=>Number.isInteger(value)&&value>0)?parsed:[];
  }catch{
    return [];
  }
}

export function achievements(profile){
  const tour=countBits(profile.tour),hidden=countBits(profile.discoveries);
  const fish=countBits(profile.fish),drinks=countBits(profile.drinks);
  const wins=profile.wins??0;
  return [
    {title:'솔라 만 첫 여행',description:'관광 명소 3곳 방문',value:tour,goal:3},
    {title:'해안 일주',description:'관광 명소 모두 방문',value:tour,goal:coastStops.length},
    {title:'숨은 입구',description:'비밀 장소 한 곳 발견',value:hidden,goal:1},
    {title:'솔라 만 탐험가',description:'비밀 장소 모두 발견',value:hidden,goal:secrets.length},
    {title:'첫 물고기',description:'물고기 한 종류 낚기',value:fish,goal:1},
    {title:'낚시 도감 완성',description:'물고기 전 종류 낚기',value:fish,goal:fishSpecies.length},
    {title:'카페 단골',description:'음료 전 종류 주문',value:drinks,goal:cafeMenu.length},
    {title:'결승선 통과',description:'해안 레이스 완주 기록 남기기',value:Number((profile.race_best??0)>0),goal:1},
    {title:'아케이드 정복',description:'보상이 있는 게임 전 종류 클리어',value:countBits(profile.clears),goal:clearModes.length},
    {title:'열 번째 승리',description:'게임 10회 클리어',value:wins,goal:10},
    {title:'나만의 차고',description:'탈것 전 종류 모으기',value:countBits(profile.vehicles),goal:vehicles.length},
    {title:'옷장 수집가',description:'의상 전 종류 모으기',value:countBits(profile.owned??1),goal:wardrobe.length}
  ];
}
