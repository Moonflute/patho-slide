// Generated from scripts/barrier/grids.json. All axes here are X,Y,Z in nm.
export type Vector=[number,number,number]
export type Grid={dims:Vector;origin:Vector;step:number;bytes:number}
export const grids={
  loop:{"dims":[192,176,80],"origin":[4126,9118,3870],"step":64,"bytes":1577548},
  wall:{"dims":[272,176,128],"origin":[7430,17350,5318],"step":16,"bytes":3500159},
  slit:{"dims":[320,320,128],"origin":[9344,18304,6144],"step":4,"bytes":8641295},
} satisfies Record<string,Grid>
export type Level=keyof typeof grids
