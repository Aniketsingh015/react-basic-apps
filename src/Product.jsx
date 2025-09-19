import "./Product.css";
import Prices from "./Prices";

export default function Product({title,idx}){

 let oldPrice=["₹10000","₹90000","₹12000","₹15000"];
 let newPrice=["₹8000","₹85000","₹10000","₹12000"];
 let description=["High quality wireless mouse","Lightweight laptop with M1 chip","Precision stylus for iPad","Wireless earbuds with great sound"];
    
    return(

        <div className="Product">
            <h3>{title}</h3>
            <h4>{description [idx]}</h4>
            <Prices oldPrice={oldPrice[idx]} newPrice={newPrice[idx]}/>
            
           
            
        </div>
    )
}