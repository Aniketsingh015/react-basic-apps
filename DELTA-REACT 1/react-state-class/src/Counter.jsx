import { useState } from "react";
export default function Counter() {
  let [count, setCount] = useState(0);

//   console.log("component is renderd");
//   console.log(`count=${count}`);

  let increaseCount=()=> {
    // setCount(count + 1);
    // console.log(`new value of count=${count}`);
    // console.log(count);
    // we will now use call backs for the updations 
setCount((currCount)=>{
return currCount+1;
});

setCount((currCount)=>{
   return currCount+1;
    });
  }

  return (
    <div>
      <h3>Count={count}</h3>
      <button onClick={increaseCount}>Increase count</button>
    </div>
  );
}
