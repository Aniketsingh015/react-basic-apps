import {useState} from 'react';
export default function LikeButton(){

    let[click,setClick]=useState(false);
    let likeStyle={color:"red"};

   function clicked(){
    setClick(!click);
    console.log("true");
   }
return(
    <div>
        
        <p onClick={clicked}>{
            click?<i class="fa-solid fa-heart" style={likeStyle}></i>:<i className="fa-regular fa-heart" ></i>
            
        }
        </p>
    </div>
)
}
