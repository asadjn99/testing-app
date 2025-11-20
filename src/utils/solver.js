import Cube from 'rubiks-cube-solver';

export const solveRubiksCube = (cubeState) => {
  try {
    // Convert your color array to solver format
    const cube = new Cube();
    cube.parse(cubeState);
    
    const solution = cube.solve();
    return solution.split(' ');
  } catch (error) {
    console.error('Solver error:', error);
    return null;
  }
};