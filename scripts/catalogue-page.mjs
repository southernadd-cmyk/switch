/**
 * Turn to the catalogue page that holds a game, as a player would. The catalogue is
 * alphabetical, so any game can move to a later page when another is added.
 */
export async function showGamePage(page,id,select=button=>button.click()){
 await page.locator('#menu .comic-game[data-game]').first().waitFor({timeout:20000});
 const card=page.locator('#menu .comic-game[data-game="'+id+'"]'),more=page.locator('#menu .comic-more');
 for(let turn=0;turn<20&&!await card.count()&&await more.count();turn++)await select(more);
 await card.first().waitFor({timeout:20000});
}
